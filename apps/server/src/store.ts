// Data access: SQL + row mapping. No permission logic here; see policy.ts.
import { mergeConfig, type EffectiveConfig, type Game, type HaloConfigData, type Moment, type MomentType, type Note, type Team, type User } from "@halo/shared";
import type { DB } from "./db";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const mapTeam = (r: Row): Team => ({ id: r.id, name: r.name, primaryColor: r.primary_color, logoUrl: r.logo_url });
export const mapGame = (r: Row): Game => ({
  id: r.id, homeTeamId: r.home_team_id, awayTeamId: r.away_team_id, date: r.date,
  score: [r.home_score, r.away_score], videoUrl: r.video_url,
});
export const mapMoment = (r: Row): Moment => ({
  id: r.id, gameId: r.game_id, teamId: r.team_id, type: r.type, startSec: r.start_sec, endSec: r.end_sec,
  playerId: r.player_id, assistById: r.assist_by_id, status: r.status, fixedBy: r.fixed_by, updatedAt: r.updated_at,
  assistOf: r.assist_of ?? null,
});
export const mapNote = (r: Row): Note => ({
  id: r.id, momentId: r.moment_id, authorId: r.author_id, text: r.text,
  audience: r.audience_player_id ? { playerId: r.audience_player_id } : "team", createdAt: r.created_at,
});

export function createStore(db: DB) {
  const teamIdsOf = (userId: string): string[] =>
    (db.prepare("SELECT team_id FROM memberships WHERE user_id = ? ORDER BY team_id").all(userId) as Row[]).map((r) => r.team_id);

  const mapUser = (r: Row): User => ({
    id: r.id, name: r.name, role: r.role, jersey: r.jersey, position: r.position, teamIds: teamIdsOf(r.id),
  });

  return {
    // users
    getUser: (id: string) => {
      const r = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as Row | undefined;
      return r ? mapUser(r) : undefined;
    },
    listUsers: () => (db.prepare("SELECT * FROM users ORDER BY role, name").all() as Row[]).map(mapUser),
    listTeamMembers: (teamId: string) =>
      (db.prepare(
        `SELECT u.* FROM users u JOIN memberships m ON m.user_id = u.id
         WHERE m.team_id = ? ORDER BY u.role DESC, u.jersey`,
      ).all(teamId) as Row[]).map(mapUser),

    // teams
    getTeam: (id: string) => {
      const r = db.prepare("SELECT * FROM teams WHERE id = ?").get(id) as Row | undefined;
      return r ? mapTeam(r) : undefined;
    },
    listTeams: (ids?: string[]) => {
      if (!ids) return (db.prepare("SELECT * FROM teams ORDER BY name").all() as Row[]).map(mapTeam);
      if (ids.length === 0) return [];
      return (db.prepare(`SELECT * FROM teams WHERE id IN (${ids.map(() => "?").join(",")}) ORDER BY name`).all(...ids) as Row[]).map(mapTeam);
    },

    // games
    getGame: (id: string) => {
      const r = db.prepare("SELECT * FROM games WHERE id = ?").get(id) as Row | undefined;
      return r ? mapGame(r) : undefined;
    },
    /** teamIds undefined = all games (admin). */
    listGames: (teamIds?: string[]) => {
      if (!teamIds) return (db.prepare("SELECT * FROM games ORDER BY date DESC").all() as Row[]).map(mapGame);
      if (teamIds.length === 0) return [];
      const ph = teamIds.map(() => "?").join(",");
      return (db.prepare(
        `SELECT * FROM games WHERE home_team_id IN (${ph}) OR away_team_id IN (${ph}) ORDER BY date DESC`,
      ).all(...teamIds, ...teamIds) as Row[]).map(mapGame);
    },

    // moments
    getMoment: (id: string) => {
      const r = db.prepare("SELECT * FROM moments WHERE id = ?").get(id) as Row | undefined;
      return r ? mapMoment(r) : undefined;
    },
    /**
     * Applies a MomentScope from policy.ts in SQL, so hidden rows never leave the database.
     * scope.rules: one rule per team the caller may see; types null = all types.
     */
    queryMoments: (q: {
      rules: { teamId: string; types: MomentType[] | null; excludeWrong: boolean }[];
      gameId?: string;
      type?: MomentType;
      playerId?: string;
      involvingPlayerId?: string; // scorer or assister
    }) => {
      if (q.rules.length === 0) return [];
      const where: string[] = [];
      const params: unknown[] = [];
      const ruleSql = q.rules.map((r) => {
        const parts = ["team_id = ?"];
        params.push(r.teamId);
        if (r.types) {
          if (r.types.length === 0) return "0";
          parts.push(`type IN (${r.types.map(() => "?").join(",")})`);
          params.push(...r.types);
        }
        if (r.excludeWrong) parts.push("status != 'wrong'");
        return `(${parts.join(" AND ")})`;
      });
      where.push(`(${ruleSql.join(" OR ")})`);
      if (q.gameId) { where.push("game_id = ?"); params.push(q.gameId); }
      if (q.type) { where.push("type = ?"); params.push(q.type); }
      if (q.playerId) { where.push("player_id = ?"); params.push(q.playerId); }
      if (q.involvingPlayerId) {
        where.push("(player_id = ? OR assist_by_id = ?)");
        params.push(q.involvingPlayerId, q.involvingPlayerId);
      }
      const sql = `SELECT * FROM moments WHERE ${where.join(" AND ")} ORDER BY game_id, start_sec`;
      return (db.prepare(sql).all(...params) as Row[]).map(mapMoment);
    },

    // notes
    listNotes: (momentId: string) =>
      (db.prepare("SELECT * FROM notes WHERE moment_id = ? ORDER BY created_at").all(momentId) as Row[]).map(mapNote),

    // config
    getConfigRow: (scope: string): HaloConfigData | null => {
      const r = db.prepare("SELECT data FROM config WHERE scope = ?").get(scope) as Row | undefined;
      return r ? JSON.parse(r.data) : null;
    },
    listConfigRows: () =>
      (db.prepare("SELECT scope, data FROM config ORDER BY scope").all() as Row[]).map((r) => ({ scope: r.scope as string, data: JSON.parse(r.data) as HaloConfigData })),
    effectiveConfig(teamId: string): EffectiveConfig {
      return mergeConfig(this.getConfigRow("global"), this.getConfigRow(teamId));
    },
  };
}

export type Store = ReturnType<typeof createStore>;
