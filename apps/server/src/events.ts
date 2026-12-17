// In-process pub/sub for live updates. At scale this becomes Redis pub/sub behind the same interface.
import { EventEmitter } from "node:events";
import type { HaloEvent, User } from "@halo/shared";

export function createBus() {
  const ee = new EventEmitter();
  ee.setMaxListeners(0);
  return {
    publish: (e: HaloEvent) => ee.emit("event", e),
    subscribe: (fn: (e: HaloEvent) => void) => {
      ee.on("event", fn);
      return () => ee.off("event", fn);
    },
  };
}
export type Bus = ReturnType<typeof createBus>;

/** Events only say "what changed"; clients refetch through the permission-checked API. */
export const shouldDeliver = (u: User, e: HaloEvent) =>
  u.role === "admin" || e.teamId === null || u.teamIds.includes(e.teamId);
