import { Hono } from "hono";
import { configBody } from "@halo/shared";
import { canManage, canViewTeam, ensure, notFound } from "../policy";
import { parseBody, type AppEnv, type Deps } from "../context";

export function configRoutes({ db, store, mutate }: Deps) {
  const r = new Hono<AppEnv>();

  // What the Halo app uses: global + team override, merged.
  r.get("/config/effective/:teamId", (c) => {
    const teamId = c.req.param("teamId");
    ensure(canViewTeam(c.get("user"), teamId));
    return c.json(store.effectiveConfig(teamId));
  });

  // Admin: raw rows, so the screen can show what is inherited vs overridden.
  r.get("/config", (c) => {
    ensure(canManage(c.get("user")));
    return c.json(store.listConfigRows());
  });

  // scope = "global" | teamId. The body replaces that scope's overrides; omit a field to inherit.
  r.put("/config/:scope", async (c) => {
    const user = c.get("user");
    ensure(canManage(user));
    const scope = c.req.param("scope");
    if (scope !== "global" && !store.getTeam(scope)) notFound("Team not found");
    const body = await parseBody(c, configBody);
    const before = store.getConfigRow(scope);
    const after = mutate({
      actor: user, action: "config.update", entity: "config", entityId: scope, before,
      run: () => {
        db.prepare("INSERT INTO config (scope, data) VALUES (?, ?) ON CONFLICT(scope) DO UPDATE SET data = excluded.data")
          .run(scope, JSON.stringify(body));
        return store.getConfigRow(scope);
      },
      event: { type: "config.changed", teamId: scope === "global" ? null : scope },
    });
    return c.json(after);
  });

  r.get("/audit", (c) => {
    ensure(canManage(c.get("user")));
    const limit = Math.min(Number(c.req.query("limit") ?? 200), 1000);
    const rows = db.prepare(
      `SELECT a.*, u.name AS actor_name FROM audit a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.at DESC LIMIT ?`,
    ).all(limit) as Record<string, string>[];
    return c.json(rows.map((a) => ({
      id: a.id, actorId: a.actor_id, actorName: a.actor_name, action: a.action, entity: a.entity, entityId: a.entity_id,
      before: a.before ? JSON.parse(a.before) : null, after: a.after ? JSON.parse(a.after) : null, at: a.at,
    })));
  });

  return r;
}
