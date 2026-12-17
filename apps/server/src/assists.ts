// A made shot with an assister has a matching `assist` moment for that player (as a detection
// pipeline would tag the pass). "My moments" and stats count those assist moments, so a shot
// entered or fixed by hand must keep its assist moment in step. Called inside mutate()'s
// transaction, right after the moment write, so the pair always changes together.
import { randomUUID } from "node:crypto";
import type { Moment } from "@halo/shared";
import type { DB } from "./db";

const ASSIST_LEAD_SEC = 1.5; // the pass comes just before the shot

export function syncAssist(db: DB, m: Moment, actorId: string) {
  const now = new Date().toISOString();

  if (m.assistOf) {
    // Edited from the assist side: the shot's assistById follows it. Retyped or marked wrong = no assist.
    const assister = m.type === "assist" && m.status !== "wrong" ? m.playerId : null;
    db.prepare("UPDATE moments SET assist_by_id = ?, updated_at = ? WHERE id = ? AND type = 'made_shot'").run(assister, now, m.assistOf);
    return;
  }

  const linked = db.prepare("SELECT id, status FROM moments WHERE assist_of = ?").get(m.id) as { id: string; status: string } | undefined;
  const wanted = m.type === "made_shot" && !!m.assistById && m.status !== "wrong";

  if (!wanted) {
    // No longer an assisted shot: retire the assist (never delete: notes may point at it).
    if (linked && linked.status !== "wrong") {
      db.prepare("UPDATE moments SET status = 'wrong', fixed_by = ?, updated_at = ? WHERE id = ?").run(actorId, now, linked.id);
    }
    return;
  }

  const start = Math.max(0, m.startSec - ASSIST_LEAD_SEC);
  const end = Math.max(start, m.endSec - ASSIST_LEAD_SEC);
  // Follows the shot's status: an admin entry stays "auto", a coach fix makes both "fixed".
  const status = m.status;
  const fixedBy = status === "auto" ? null : (m.fixedBy ?? actorId);
  if (linked) {
    db.prepare(
      "UPDATE moments SET type = 'assist', player_id = ?, assist_by_id = NULL, start_sec = ?, end_sec = ?, status = ?, fixed_by = ?, updated_at = ? WHERE id = ?",
    ).run(m.assistById, start, end, status, fixedBy, now, linked.id);
  } else {
    db.prepare(
      `INSERT INTO moments (id, game_id, team_id, type, start_sec, end_sec, player_id, assist_by_id, status, fixed_by, updated_at, assist_of)
       VALUES (?, ?, ?, 'assist', ?, ?, ?, NULL, ?, ?, ?, ?)`,
    ).run(`m-${randomUUID().slice(0, 8)}`, m.gameId, m.teamId, start, end, m.assistById, status, fixedBy, now, m.id);
  }
}
