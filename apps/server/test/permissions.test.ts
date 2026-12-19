// These tests call the API the way a curious player with curl would.
// They prove permissions are enforced where data is served, not only in the UI.
import { beforeEach, describe, expect, it } from "vitest";
import type { Game, Moment, Note } from "@halo/shared";
import { createDb } from "../src/db";
import { seed, SEED_USERS as U } from "../src/seed";
import { createApp } from "../src/app";

let app: ReturnType<typeof createApp>["app"];
let db: ReturnType<typeof createDb>;
// Expected counts come from the seeded data, so growing the seed never breaks these checks.
const gameCount = (teamId?: string) =>
  (teamId
    ? db.prepare("SELECT COUNT(*) n FROM games WHERE home_team_id = ? OR away_team_id = ?").get(teamId, teamId)
    : db.prepare("SELECT COUNT(*) n FROM games").get()) as { n: number };

beforeEach(() => {
  db = createDb(":memory:");
  seed(db);
  app = createApp(db).app;
});

async function call<T = unknown>(as: string | null, method: string, path: string, body?: unknown) {
  const res = await app.request(`/api${path}`, {
    method,
    headers: { "content-type": "application/json", ...(as ? { authorization: `Bearer ${as}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as T };
}
const get = <T,>(as: string | null, p: string) => call<T>(as, "GET", p);

// g-4 and g-5 are Waves vs Lions: the Hawks are not in them.
const OTHER_TEAMS_GAME = "g-4";
const HAWKS_VS_WAVES = "g-1";

describe("auth", () => {
  it("rejects requests without a user", async () => {
    expect((await get(null, "/games")).status).toBe(401);
    expect((await get("nobody", "/games")).status).toBe(401);
  });
});

describe("games", () => {
  it("a player lists only their own team's games", async () => {
    const { body } = await get<Game[]>(U.hawksPlayer, "/games");
    expect(body.length).toBe(gameCount("t-hawks").n);
    expect(body.every((g) => g.homeTeamId === "t-hawks" || g.awayTeamId === "t-hawks")).toBe(true);
  });

  it("a player cannot fetch another team's game or its moments directly", async () => {
    expect((await get(U.hawksPlayer, `/games/${OTHER_TEAMS_GAME}`)).status).toBe(403);
    expect((await get(U.hawksPlayer, `/games/${OTHER_TEAMS_GAME}/moments`)).status).toBe(403);
    expect((await get(U.hawksPlayer, `/games?teamId=t-waves`)).status).toBe(403);
  });

  it("admin sees all games", async () => {
    expect((await get<Game[]>(U.admin, "/games")).body.length).toBe(gameCount().n);
  });
});

describe("moments", () => {
  it("players and coaches only get their own team's moments", async () => {
    for (const who of [U.hawksPlayer, U.hawksCoach]) {
      const { body } = await get<Moment[]>(who, `/games/${HAWKS_VS_WAVES}/moments`);
      expect(body.length).toBeGreaterThan(20);
      expect(body.every((m) => m.teamId === "t-hawks")).toBe(true);
    }
  });

  it("moment types hidden by Admin never reach players, even via query params", async () => {
    await call(U.admin, "PUT", "/config/t-hawks", { playerMomentTypes: ["made_shot", "assist"] });

    const player = await get<Moment[]>(U.hawksPlayer, `/games/${HAWKS_VS_WAVES}/moments`);
    expect(player.body.some((m) => m.type === "rebound")).toBe(false);
    const sneaky = await get<Moment[]>(U.hawksPlayer, `/games/${HAWKS_VS_WAVES}/moments?type=rebound`);
    expect(sneaky.body).toEqual([]);

    const coach = await get<Moment[]>(U.hawksCoach, `/games/${HAWKS_VS_WAVES}/moments`);
    expect(coach.body.some((m) => m.type === "rebound")).toBe(true);

    // another team is unaffected by a Hawks-only override
    const waves = await get<Moment[]>(U.wavesPlayer, `/games/${HAWKS_VS_WAVES}/moments`);
    expect(waves.body.some((m) => m.type === "rebound")).toBe(true);
  });

  it("global config applies unless a team overrides it", async () => {
    await call(U.admin, "PUT", "/config/global", { playerMomentTypes: ["made_shot"] });
    const { body } = await get<Moment[]>(U.wavesPlayer, `/games/${HAWKS_VS_WAVES}/moments`);
    expect(body.every((m) => m.type === "made_shot")).toBe(true);
  });

  it("players cannot fix moments; coaches only fix their own team's", async () => {
    const hawks = (await get<Moment[]>(U.hawksCoach, `/games/${HAWKS_VS_WAVES}/moments`)).body[0];
    expect((await call(U.hawksPlayer, "PATCH", `/moments/${hawks.id}`, { status: "wrong" })).status).toBe(403);
    expect((await call(U.wavesCoach, "PATCH", `/moments/${hawks.id}`, { status: "wrong" })).status).toBe(404);
    // coaches may not move the clip, only fix player/type/status
    expect((await call(U.hawksCoach, "PATCH", `/moments/${hawks.id}`, { startSec: 1 })).status).toBe(403);

    const fixed = await call<Moment>(U.hawksCoach, "PATCH", `/moments/${hawks.id}`, { type: "rebound" });
    expect(fixed.status).toBe(200);
    expect(fixed.body).toMatchObject({ type: "rebound", status: "fixed", fixedBy: U.hawksCoach });

    const audit = await get<{ action: string; entityId: string }[]>(U.admin, "/audit");
    expect(audit.body[0]).toMatchObject({ action: "moment.fix", entityId: hawks.id });
  });

  it("moments marked wrong disappear for players", async () => {
    const m = (await get<Moment[]>(U.hawksPlayer, `/games/${HAWKS_VS_WAVES}/moments`)).body[0];
    await call(U.hawksCoach, "PATCH", `/moments/${m.id}`, { status: "wrong" });
    const after = await get<Moment[]>(U.hawksPlayer, `/games/${HAWKS_VS_WAVES}/moments`);
    expect(after.body.find((x) => x.id === m.id)).toBeUndefined();
  });
});

describe("fixing a moment: fields", () => {
  const first = async () => (await get<Moment[]>(U.hawksCoach, `/games/${HAWKS_VS_WAVES}/moments`)).body[0];

  it("a coach's edit with any field outside the fix list is refused whole", async () => {
    const m = await first();
    const res = await call<{ error?: string }>(U.hawksCoach, "PATCH", `/moments/${m.id}`, { status: "wrong", startSec: 1, endSec: 2 });
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain("Coaches cannot change: startSec, endSec");
    expect(await first()).toEqual(m); // the allowed part wasn't saved either
  });

  it("an admin can also move the clip", async () => {
    const m = await first();
    const res = await call<Moment>(U.admin, "PATCH", `/moments/${m.id}`, { startSec: m.startSec + 1 });
    expect(res.status).toBe(200);
    expect(res.body.startSec).toBe(m.startSec + 1);
  });
});

describe("my moments", () => {
  it("only players have them", async () => {
    const mine = await get<Moment[]>(U.hawksPlayer, "/me/moments");
    expect(mine.status).toBe(200);
    expect(mine.body.length).toBeGreaterThan(0);
    for (const who of [U.hawksCoach, U.admin]) expect((await get(who, "/me/moments")).status).toBe(403);
  });
});

describe("notes", () => {
  const momentWithNotes = async () => {
    const shots = (await get<Moment[]>(U.hawksCoach, `/games/${HAWKS_VS_WAVES}/moments?type=made_shot`)).body;
    for (const m of shots) {
      const notes = (await get<Note[]>(U.hawksCoach, `/moments/${m.id}/notes`)).body;
      if (notes.length) return { m, notes };
    }
    throw new Error("seed has no notes in g-1");
  };

  it("players cannot write notes", async () => {
    const { m } = await momentWithNotes();
    expect((await call(U.hawksPlayer, "POST", `/moments/${m.id}/notes`, { text: "hi", audience: "team" })).status).toBe(403);
  });

  it("a note to one player is hidden from teammates", async () => {
    const { m } = await momentWithNotes();
    const target = (await get<Note[]>(U.hawksCoach, `/moments/${m.id}/notes`)).body.find((n) => n.audience !== "team")!;
    const targetId = (target.audience as { playerId: string }).playerId;
    const teammate = targetId === "p-hawks-2" ? "p-hawks-3" : "p-hawks-2";

    const forTarget = await get<Note[]>(targetId, `/moments/${m.id}/notes`);
    expect(forTarget.body.some((n) => n.id === target.id)).toBe(true);
    const forTeammate = await get<Note[]>(teammate, `/moments/${m.id}/notes`);
    expect(forTeammate.body.some((n) => n.id === target.id)).toBe(false);
    expect(forTeammate.body.some((n) => n.audience === "team")).toBe(true);
  });

  it("notesToPlayers off hides all notes from players but not coaches", async () => {
    const { m } = await momentWithNotes();
    await call(U.admin, "PUT", "/config/t-hawks", { features: { notesToPlayers: false } });
    expect((await get<Note[]>(U.hawksPlayer, `/moments/${m.id}/notes`)).body).toEqual([]);
    expect((await get<Note[]>(U.hawksCoach, `/moments/${m.id}/notes`)).body.length).toBeGreaterThan(0);
  });
});

describe("stats", () => {
  it("players see only their own stats, and only when the toggle is on", async () => {
    expect((await get(U.hawksPlayer, `/players/${U.hawksPlayer}/stats`)).status).toBe(200);
    expect((await get(U.hawksPlayer, `/players/p-hawks-2/stats`)).status).toBe(403);
    await call(U.admin, "PUT", "/config/t-hawks", { features: { playerStats: false } });
    expect((await get(U.hawksPlayer, `/players/${U.hawksPlayer}/stats`)).status).toBe(403);
    expect((await get(U.hawksCoach, `/players/p-hawks-2/stats`)).status).toBe(200);
    expect((await get(U.wavesCoach, `/players/p-hawks-2/stats`)).status).toBe(403);
  });
});

describe("stats: hidden types", () => {
  type Stats = { games: { madeShots: number | null; assists: number | null; rebounds: number | null }[] };
  it("types hidden by Admin come back as null for the player, and as numbers for coach and admin", async () => {
    await call(U.admin, "PUT", "/config/t-hawks", { playerMomentTypes: ["made_shot"] });
    const path = `/players/${U.hawksPlayer}/stats`;

    const mine = (await get<Stats>(U.hawksPlayer, path)).body.games;
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((g) => typeof g.madeShots === "number" && g.assists === null && g.rebounds === null)).toBe(true);

    for (const who of [U.hawksCoach, U.admin]) {
      const { games } = (await get<Stats>(who, path)).body;
      expect(games.every((g) => [g.madeShots, g.assists, g.rebounds].every((n) => typeof n === "number"))).toBe(true);
    }
  });
});

describe("game summary", () => {
  const teams = async (who: string, game = HAWKS_VS_WAVES) =>
    (await get<{ teamId: string }[]>(who, `/games/${game}/summary`)).body.map((t) => t.teamId).sort();

  it("players never get it, whether or not the game exists", async () => {
    expect((await get(U.hawksPlayer, `/games/${HAWKS_VS_WAVES}/summary`)).status).toBe(403);
    expect((await get(U.hawksPlayer, "/games/nope/summary")).status).toBe(403);
  });

  it("a coach gets only their own team, and no game their team isn't in", async () => {
    expect(await teams(U.hawksCoach)).toEqual(["t-hawks"]);
    expect(await teams(U.wavesCoach)).toEqual(["t-waves"]);
    expect((await get(U.hawksCoach, `/games/${OTHER_TEAMS_GAME}/summary`)).status).toBe(403);
    expect((await get(U.hawksCoach, "/games/nope/summary")).status).toBe(404);
  });

  it("admin gets both teams", async () => {
    expect(await teams(U.admin)).toEqual(["t-hawks", "t-waves"]);
  });
});

describe("live updates", () => {
  /** Opens the real event stream, publishes one event per team and then a global one, and returns the teams received. */
  async function received(who: string) {
    const { app, deps } = createApp(db);
    const res = await app.request(`/api/events?token=${who}`);
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let text = "";
    const readUntil = async (mark: string) => {
      while (!text.includes(mark)) {
        const { value, done } = await reader.read();
        if (done) throw new Error("stream ended early");
        text += decoder.decode(value, { stream: true });
      }
    };
    await readUntil("event: ready");
    for (const teamId of ["t-hawks", "t-waves"]) deps.bus.publish({ type: "team.changed", teamId });
    deps.bus.publish({ type: "config.changed", teamId: null }); // goes to everyone, so it marks the end
    await readUntil("config.changed");
    await reader.cancel();
    return [...text.matchAll(/"type":"team.changed","teamId":"([^"]+)"/g)].map((m) => m[1]);
  }

  it("players and coaches only hear about their own team and global changes", async () => {
    expect(await received(U.hawksPlayer)).toEqual(["t-hawks"]);
    expect(await received(U.wavesCoach)).toEqual(["t-waves"]);
  });

  it("admin hears about every team", async () => {
    expect(await received(U.admin)).toEqual(["t-hawks", "t-waves"]);
  });
});

describe("admin-only", () => {
  it("only admins change config or manage teams", async () => {
    for (const who of [U.hawksPlayer, U.hawksCoach]) {
      expect((await call(who, "PUT", "/config/global", { playerMomentTypes: [] })).status).toBe(403);
      expect((await call(who, "POST", "/teams", { name: "X" })).status).toBe(403);
      expect((await get(who, "/audit")).status).toBe(403);
    }
  });
});
