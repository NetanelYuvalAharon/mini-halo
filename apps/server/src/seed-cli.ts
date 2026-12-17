import { existsSync, rmSync } from "node:fs";
import { createDb } from "./db";
import { seed } from "./seed";
import { DB_FILE } from "./paths";

const force = process.argv.includes("--force");
if (existsSync(DB_FILE) && !force) {
  console.log(`[seed] ${DB_FILE} exists, keeping it (use "pnpm seed --force" to reset)`);
} else {
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) rmSync(f, { force: true });
  const db = createDb(DB_FILE);
  seed(db);
  const n = (t: string) => (db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as { c: number }).c;
  console.log(`[seed] ${n("teams")} teams, ${n("users")} users, ${n("games")} games, ${n("moments")} moments`);
  db.close();
}
