// "My moments" and stats must include assists entered or fixed by hand, not just seeded ones.
// The API keeps a made shot's assist moment in step with its assistById.
import { beforeEach, describe, expect, it } from "vitest";
import type { Moment } from "@halo/shared";
import { createDb } from "../src/db";
import { seed, SEED_USERS as U } from "../src/seed";
import { createApp } from "../src/app";

let app: ReturnType<typeof createApp>["app"];

beforeEach(() => {
  const db = createDb(":memory:");
  seed(db);
  app = createApp(db).app;
});

async function call<T = unknown>(as: string, method: string, path: string, body?: unknown) {
  const res = await app.request(`/api${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${as}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as T };
}

const SCORER = U.hawksPlayer; // p-hawks-1
const PASSER = "p-hawks-2";
const OTHER = "p-hawks-3";

const myMoments = async (who: string) => (await call<Moment[]>(who, "GET", "/me/moments")).body;
const g1Assists = async (who: string) => {
  const { body } = await call<{ games: { gameId: string; assists: number }[] }>(who, "GET", `/players/${who}/stats?teamId=t-hawks`);
  return body.games.find((g) => g.gameId === "g-1")!.assists;
};
const addAssistedShot = async () =>
  (await call<Moment>(U.admin, "POST", "/games/g-1/moments", { teamId: "t-hawks", type: "made_shot", startSec: 100, playerId: SCORER, assistById: PASSER })).body;
const assistOf = async (shotId: string) =>
  (await call<Moment[]>(U.admin, "GET", "/games/g-1/moments")).body.find((m) => m.assistOf === shotId);

describe("assists entered by hand", () => {
  it("an Admin-entered assist reaches the passer's My moments and stats", async () => {
    const [moments, assists] = [(await myMoments(PASSER)).length, await g1Assists(PASSER)];
    const shot = await addAssistedShot();
    expect((await myMoments(PASSER)).length).toBe(moments + 1);
    expect(await g1Assists(PASSER)).toBe(assists + 1);
    expect(await assistOf(shot.id)).toMatchObject({ type: "assist", playerId: PASSER, startSec: 98.5, status: "auto" });
  });

  it("a coach changing the assister moves the assist to the new player", async () => {
    const shot = await addAssistedShot();
    const [passer, other] = [await g1Assists(PASSER), await g1Assists(OTHER)];
    expect((await call(U.hawksCoach, "PATCH", `/moments/${shot.id}`, { assistById: OTHER })).status).toBe(200);
    expect(await g1Assists(PASSER)).toBe(passer - 1);
    expect(await g1Assists(OTHER)).toBe(other + 1);
    expect(await assistOf(shot.id)).toMatchObject({ playerId: OTHER, status: "fixed", fixedBy: U.hawksCoach });
  });

  it("removing the assist, or marking the shot wrong, retires the assist moment", async () => {
    const shot = await addAssistedShot();
    const before = await g1Assists(PASSER);
    await call(U.hawksCoach, "PATCH", `/moments/${shot.id}`, { assistById: null });
    expect(await g1Assists(PASSER)).toBe(before - 1);
    expect((await assistOf(shot.id))?.status).toBe("wrong"); // kept, not deleted: notes may point at it

    await call(U.hawksCoach, "PATCH", `/moments/${shot.id}`, { assistById: PASSER }); // back again
    expect(await g1Assists(PASSER)).toBe(before);
    await call(U.hawksCoach, "PATCH", `/moments/${shot.id}`, { status: "wrong" });
    expect(await g1Assists(PASSER)).toBe(before - 1);
  });

  it("fixing the assist moment itself updates the shot's assister", async () => {
    const shot = await addAssistedShot();
    const assist = (await assistOf(shot.id))!;
    await call(U.hawksCoach, "PATCH", `/moments/${assist.id}`, { playerId: OTHER });
    const after = (await call<Moment[]>(U.admin, "GET", "/games/g-1/moments")).body.find((m) => m.id === shot.id)!;
    expect(after.assistById).toBe(OTHER);
    await call(U.hawksCoach, "PATCH", `/moments/${assist.id}`, { status: "wrong" });
    expect((await call<Moment[]>(U.admin, "GET", "/games/g-1/moments")).body.find((m) => m.id === shot.id)!.assistById).toBeNull();
  });

  it("seeded assists are linked to their shots", async () => {
    const all = (await call<Moment[]>(U.admin, "GET", "/games/g-1/moments")).body;
    const shots = all.filter((m) => m.type === "made_shot" && m.assistById);
    expect(shots.length).toBeGreaterThan(0);
    for (const s of shots) expect(all.find((m) => m.assistOf === s.id)).toMatchObject({ type: "assist", playerId: s.assistById });
  });
});
