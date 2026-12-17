import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { createNoteBody } from "@halo/shared";
import { canReadNote, canSeeMoment, canWriteNote, ensure, notFound } from "../policy";
import { parseBody, type AppEnv, type Deps } from "../context";

export function noteRoutes({ db, store, mutate }: Deps) {
  const r = new Hono<AppEnv>();

  r.get("/moments/:id/notes", (c) => {
    const user = c.get("user");
    const m = store.getMoment(c.req.param("id")) ?? notFound();
    const conf = store.effectiveConfig(m.teamId);
    if (!canSeeMoment(user, m, conf)) notFound();
    return c.json(store.listNotes(m.id).filter((n) => canReadNote(user, n, m, conf)));
  });

  r.post("/moments/:id/notes", async (c) => {
    const user = c.get("user");
    const m = store.getMoment(c.req.param("id")) ?? notFound();
    if (!canSeeMoment(user, m, store.effectiveConfig(m.teamId))) notFound();
    ensure(canWriteNote(user, m), "Only this team's coaches can write notes");
    const b = await parseBody(c, createNoteBody);
    if (b.audience !== "team") {
      const target = store.getUser(b.audience.playerId);
      ensure(target && target.role === "player" && target.teamIds.includes(m.teamId), "Player is not on this team");
    }
    const id = `n-${randomUUID().slice(0, 8)}`;
    const note = mutate({
      actor: user, action: "note.create", entity: "note", entityId: id,
      run: () => {
        db.prepare("INSERT INTO notes (id, moment_id, author_id, text, audience_player_id, created_at) VALUES (?, ?, ?, ?, ?, ?)")
          .run(id, m.id, user.id, b.text, b.audience === "team" ? null : b.audience.playerId, new Date().toISOString());
        return store.listNotes(m.id).find((n) => n.id === id)!;
      },
      event: { type: "note.changed", teamId: m.teamId, momentId: m.id },
    });
    return c.json(note, 201);
  });

  return r;
}
