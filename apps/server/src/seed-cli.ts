import { existsSync } from "node:fs";
import { createDb, resetDb } from "./db";
import { seed } from "./seed";
import { DB_FILE } from "./paths";

const force = process.argv.includes("--force");
if (existsSync(DB_FILE) && !force) {
  console.log(`[seed] ${DB_FILE} exists, keeping it (use "pnpm seed --force" to reset)`);
} else {
  // Reset in place instead of deleting the file: on Windows a running API holds halo.db open,
  // so rm fails with EPERM. Dropping tables works on every OS, even with the server up.
  const db = createDb(DB_FILE);
  resetDb(db);
  seed(db);
  const n = (t: string) => (db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as { c: number }).c;
  console.log(`[seed] ${n("teams")} teams, ${n("users")} users, ${n("games")} games, ${n("moments")} moments`);
  db.close();
}
