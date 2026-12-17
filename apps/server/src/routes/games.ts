// Games, moments, coach fixes, stats.
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import {
  COACH_FIX_FIELDS, createGameBody, createMomentBody, momentType, updateMomentBody,
  type Moment, type MomentType, type PlayerGameStats,
} from "@halo/shared";
import {
  canFixMoment, canManage, canSeeMoment, canViewGame, canViewPlayerStats, ensure, forbid,
  isAdmin, isCoach, isPlayer, momentRules, notFound, visibleTeamIds,
} from "../policy";
import { parseBody, type AppEnv, type Deps } from "../context";
import { syncAssist } from "../assists";

export function gameRoutes({ db, store, mutate }: Deps) {
  const r = new Hono<AppEnv>();
  const cfg = (teamId: string) => store.effectiveConfig(teamId);

  r.get("/games", (c) => {
    const user = c.get("user");
    const teamId = c.req.query("teamId");
    let teams = visibleTeamIds(user);
    if (teamId) {
      ensure(!teams || teams.includes(teamId));
      teams = [teamId];
    }
    return c.json(store.listGames(teams));
  });

  r.get("/games/:id", (c) => {
    const game = store.getGame(c.req.param("id")) ?? notFound();
    ensure(canViewGame(c.get("user"), game));
    return c.json(game);
  });

  r.post("/games", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const b = await parseBody(c, createGameBody);
    const id = `g-${randomUUID().slice(0, 8)}`;
    const game = mutate({
      actor: user, action: "game.create", entity: "game", entityId: id,
      run: () => {
        db.prepare("INSERT INTO games (id, home_team_id, away_team_id, date, home_score, away_score, video_url) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(id, b.homeTeamId, b.awayTeamId, b.date, b.score[0], b.score[1], b.videoUrl);
        return store.getGame(id)!;
      },
      event: { type: "game.changed", teamId: null, gameId: id },
    });
    return c.json(game, 201);
  });

  // Moments of a game, filtered in SQL by role + config. ?type=&playerId= are UI filters on top.
  r.get("/games/:id/moments", (c) => {
    const user = c.get("user");
    const game = store.getGame(c.req.param("id")) ?? notFound();
    ensure(canViewGame(user, game));
    const t = c.req.query("type");
    const type = t ? (momentType.parse(t) as MomentType) : undefined;
    return c.json(
      store.queryMoments({
        rules: momentRules(user, [game.homeTeamId, game.awayTeamId], cfg),
        gameId: game.id,
        type,
        playerId: c.req.query("playerId") || undefined,
      }),
    );
  });

  r.post("/games/:id/moments", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const game = store.getGame(c.req.param("id")) ?? notFound();
    const b = await parseBody(c, createMomentBody);
    if (b.teamId !== game.homeTeamId && b.teamId !== game.awayTeamId) forbid("Team is not in this game");
    const id = `m-${randomUUID().slice(0, 8)}`;
    const m = mutate({
      actor: user, action: "moment.create", entity: "moment", entityId: id,
      run: () => {
        db.prepare(
          `INSERT INTO moments (id, game_id, team_id, type, start_sec, end_sec, player_id, assist_by_id, status, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'auto', ?)`,
        ).run(id, game.id, b.teamId, b.type, b.startSec, b.endSec ?? b.startSec + 8, b.playerId, b.assistById ?? null, new Date().toISOString());
        const created = store.getMoment(id)!;
        syncAssist(db, created, user.id);
        return created;
      },
      event: { type: "moment.changed", teamId: b.teamId, gameId: game.id, momentId: id },
    });
    return c.json(m, 201);
  });

  // Admin edits anything; a coach may only "fix" (player, type, assist, status) on own-team moments.
  r.patch("/moments/:id", async (c) => {
    const user = c.get("user");
    const before = store.getMoment(c.req.param("id")) ?? notFound();
    // players and other teams get 404 for moments they can't see, 403 if they can see but not fix
    if (!canSeeMoment(user, before, cfg(before.teamId))) notFound();
    ensure(canFixMoment(user, before), "Only coaches of this team or admins can fix moments");
    const b = await parseBody(c, updateMomentBody);
    if (isCoach(user)) {
      const extra = Object.keys(b).filter((k) => !(COACH_FIX_FIELDS as readonly string[]).includes(k));
      if (extra.length) forbid(`Coaches cannot change: ${extra.join(", ")}`);
    }
    const next: Moment = { ...before, ...b };
    // a coach edit is a fix unless they explicitly marked it wrong
    if (isCoach(user) && b.status === undefined) next.status = "fixed";
    const m = mutate({
      actor: user, action: isCoach(user) ? "moment.fix" : "moment.update", entity: "moment", entityId: before.id, before,
      run: () => {
        db.prepare(
          `UPDATE moments SET type = ?, start_sec = ?, end_sec = ?, player_id = ?, assist_by_id = ?, status = ?, fixed_by = ?, updated_at = ? WHERE id = ?`,
        ).run(next.type, next.startSec, next.endSec, next.playerId, next.assistById ?? null, next.status,
          next.status === "auto" ? null : user.id, new Date().toISOString(), before.id);
        const updated = store.getMoment(before.id)!;
        syncAssist(db, updated, user.id);
        return updated;
      },
      event: { type: "moment.changed", teamId: before.teamId, gameId: before.gameId, momentId: before.id },
    });
    return c.json(m);
  });

  // "My moments": everything I scored or assisted, across games, visible types only.
  r.get("/me/moments", (c) => {
    const user = c.get("user");
    if (!isPlayer(user)) forbid("Only players have personal moments");
    const moments = store.queryMoments({
      rules: momentRules(user, user.teamIds, cfg).map((rule) => ({
        ...rule,
        types: (rule.types ?? []).filter((t) => t === "made_shot" || t === "assist"),
      })),
      playerId: user.id,
    });
    const games = Object.fromEntries(store.listGames(user.teamIds).map((g) => [g.id, g]));
    return c.json(moments.map((m) => ({ ...m, game: games[m.gameId] })));
  });

  // Per-game stats for one player. Types hidden from players come back as null.
  r.get("/players/:id/stats", (c) => {
    const user = c.get("user");
    const player = store.getUser(c.req.param("id")) ?? notFound();
    const teamId = c.req.query("teamId") ?? player.teamIds[0];
    if (!teamId || !player.teamIds.includes(teamId)) notFound();
    const conf = cfg(teamId);
    if (!canViewPlayerStats(user, player.id, teamId, conf)) forbid("Stats are not available");
    const rows = db.prepare(
      `SELECT game_id, type, COUNT(*) n FROM moments
       WHERE player_id = ? AND team_id = ? AND status != 'wrong' GROUP BY game_id, type`,
    ).all(player.id, teamId) as { game_id: string; type: MomentType; n: number }[];
    const show = (t: MomentType) => !isPlayer(user) || conf.playerMomentTypes.includes(t);
    const byGame = new Map<string, PlayerGameStats>();
    for (const g of store.listGames([teamId])) byGame.set(g.id, { playerId: player.id, gameId: g.id, madeShots: 0, assists: 0, rebounds: 0 });
    for (const row of rows) {
      const s = byGame.get(row.game_id);
      if (!s) continue;
      if (row.type === "made_shot") s.madeShots = row.n;
      if (row.type === "assist") s.assists = row.n;
      if (row.type === "rebound") s.rebounds = row.n;
    }
    const out = [...byGame.values()].map((s) => ({
      ...s,
      madeShots: show("made_shot") ? s.madeShots : null,
      assists: show("assist") ? s.assists : null,
      rebounds: show("rebound") ? s.rebounds : null,
    }));
    return c.json({ player, teamId, games: out });
  });

  // Coach: per-player summary of a game for their team.
  r.get("/games/:id/summary", (c) => {
    const user = c.get("user");
    if (!isCoach(user) && !isAdmin(user)) forbid();
    const game = store.getGame(c.req.param("id")) ?? notFound();
    ensure(canViewGame(user, game));
    const teamIds = [game.homeTeamId, game.awayTeamId].filter((t) => isAdmin(user) || user.teamIds.includes(t));
    return c.json(
      teamIds.map((teamId) => {
        const rows = db.prepare(
          `SELECT player_id, type, COUNT(*) n FROM moments WHERE game_id = ? AND team_id = ? AND status != 'wrong' GROUP BY player_id, type`,
        ).all(game.id, teamId) as { player_id: string; type: MomentType; n: number }[];
        const players = store.listTeamMembers(teamId).filter((u) => u.role === "player").map((p) => {
          const n = (t: MomentType) => rows.find((r) => r.player_id === p.id && r.type === t)?.n ?? 0;
          return { player: p, madeShots: n("made_shot"), assists: n("assist"), rebounds: n("rebound") };
        });
        return { teamId, players };
      }),
    );
  });

  return r;
}
