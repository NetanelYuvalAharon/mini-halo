import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { streamSSE } from "hono/streaming";
import { ZodError } from "zod";
import type { DB } from "./db";
import { createStore } from "./store";
import { createBus } from "./events";
import { canReceiveEvent } from "./policy";
import { createMutator } from "./audit";
import type { AppEnv, Deps } from "./context";
import { peopleRoutes } from "./routes/people";
import { gameRoutes } from "./routes/games";
import { noteRoutes } from "./routes/notes";
import { configRoutes } from "./routes/config";

export function createApp(db: DB) {
  const store = createStore(db);
  const bus = createBus();
  const deps: Deps = { db, store, bus, mutate: createMutator(db, bus) };

  const app = new Hono<AppEnv>().basePath("/api");

  app.onError((err, c) => {
    if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
    if (err instanceof ZodError) return c.json({ error: err.issues.map((i) => i.message).join("; ") }, 400);
    console.error(err);
    return c.json({ error: "Internal error" }, 500);
  });

  app.get("/health", (c) => c.json({ ok: true }));

  // Mocked sign-in: the picker lists users; the "token" is the user id.
  // Everything after this point is real: the server loads the user and checks policy per request.
  app.get("/auth/users", (c) =>
    c.json(store.listUsers().map(({ id, name, role, teamIds }) => ({ id, name, role, teamIds }))),
  );

  // Team names only (no config, no roster): needed for opponent labels and the sign-in picker.
  app.get("/auth/teams", (c) => c.json(store.listTeams().map(({ id, name }) => ({ id, name }))));

  app.use("*", async (c, next) => {
    // EventSource can't set headers, so SSE passes the token as ?token=
    const header = c.req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : c.req.query("token");
    const user = token ? store.getUser(token) : undefined;
    if (!user) throw new HTTPException(401, { message: "Sign in first" });
    c.set("user", user);
    await next();
  });

  // Live updates. Events carry ids only; clients refetch through the checked endpoints,
  // so SSE can never leak data a user isn't allowed to read.
  app.get("/events", (c) => {
    const user = c.get("user");
    return streamSSE(c, async (stream) => {
      const queue: string[] = [];
      let wake: (() => void) | null = null;
      const unsubscribe = bus.subscribe((e) => {
        if (!canReceiveEvent(user, e)) return;
        queue.push(JSON.stringify(e));
        wake?.();
      });
      stream.onAbort(() => {
        unsubscribe();
        wake?.();
      });
      await stream.writeSSE({ event: "ready", data: "{}" });
      while (!stream.aborted) {
        while (queue.length) await stream.writeSSE({ event: "halo", data: queue.shift()! });
        await new Promise<void>((resolve) => {
          wake = resolve;
          setTimeout(resolve, 25_000); // heartbeat
        });
        wake = null;
        if (!queue.length && !stream.aborted) await stream.writeSSE({ event: "ping", data: "" });
      }
      unsubscribe();
    });
  });

  app.route("/", peopleRoutes(deps));
  app.route("/", gameRoutes(deps));
  app.route("/", noteRoutes(deps));
  app.route("/", configRoutes(deps));

  return { app, deps };
}
