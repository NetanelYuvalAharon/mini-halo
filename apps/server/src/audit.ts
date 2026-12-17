// The single write path: every mutation goes through `mutate`, which runs the change,
// records an audit entry and publishes an event in one place.
import { randomUUID } from "node:crypto";
import type { HaloEvent, User } from "@halo/shared";
import type { DB } from "./db";
import type { Bus } from "./events";

export function createMutator(db: DB, bus: Bus) {
  const insertAudit = db.prepare(
    `INSERT INTO audit (id, actor_id, action, entity, entity_id, before, after, at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  return function mutate<T>(opts: {
    actor: User;
    action: string;
    entity: string;
    entityId: string;
    before?: unknown;
    run: () => T; // performs the write, returns the "after" value
    event?: HaloEvent | ((after: T) => HaloEvent);
  }): T {
    const after = db.transaction(() => {
      const result = opts.run();
      insertAudit.run(
        randomUUID(), opts.actor.id, opts.action, opts.entity, opts.entityId,
        opts.before === undefined ? null : JSON.stringify(opts.before),
        JSON.stringify(result ?? null), new Date().toISOString(),
      );
      return result;
    })();
    // publish after commit so subscribers refetch committed data
    if (opts.event) bus.publish(typeof opts.event === "function" ? opts.event(after) : opts.event);
    return after;
  };
}
export type Mutate = ReturnType<typeof createMutator>;
