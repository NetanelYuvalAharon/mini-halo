import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DEAD_SAMPLE_VIDEO, SAMPLE_VIDEO } from "@halo/shared";

export type DB = Database.Database;

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  primary_color TEXT NOT NULL,
  logo_url TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('player','coach','admin')),
  jersey INTEGER,
  position TEXT
);

CREATE TABLE IF NOT EXISTS memberships (
  user_id TEXT NOT NULL REFERENCES users(id),
  team_id TEXT NOT NULL REFERENCES teams(id),
  PRIMARY KEY (user_id, team_id)
);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  home_team_id TEXT NOT NULL REFERENCES teams(id),
  away_team_id TEXT NOT NULL REFERENCES teams(id),
  date TEXT NOT NULL,
  home_score INTEGER NOT NULL,
  away_score INTEGER NOT NULL,
  video_url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS moments (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id),
  team_id TEXT NOT NULL REFERENCES teams(id),
  type TEXT NOT NULL,
  start_sec REAL NOT NULL,
  end_sec REAL NOT NULL,
  player_id TEXT REFERENCES users(id),
  assist_by_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'auto',
  fixed_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL,
  -- an assist moment points at the made shot it belongs to; the API keeps the pair in step
  assist_of TEXT REFERENCES moments(id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS moments_game ON moments(game_id, start_sec);
CREATE INDEX IF NOT EXISTS moments_player ON moments(player_id);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  moment_id TEXT NOT NULL REFERENCES moments(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  text TEXT NOT NULL,
  audience_player_id TEXT REFERENCES users(id), -- NULL = whole team
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_moment ON notes(moment_id);

CREATE TABLE IF NOT EXISTS config (
  scope TEXT PRIMARY KEY, -- 'global' or a team id
  data TEXT NOT NULL      -- JSON HaloConfigData
);

CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before TEXT,
  after TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_at ON audit(at DESC);
`;

// Children first so foreign keys never block a drop.
const TABLES = ["audit", "config", "notes", "moments", "games", "memberships", "users", "teams"];

/** Empty the database in place (drop + recreate every table) in one transaction. */
export function resetDb(db: DB) {
  db.pragma("foreign_keys = OFF");
  db.transaction(() => {
    for (const t of TABLES) db.exec(`DROP TABLE IF EXISTS ${t}`);
    db.exec(SCHEMA);
    migrate(db);
  })();
  db.pragma("foreign_keys = ON");
}

export function createDb(file = ":memory:"): DB {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true }); // HALO_DB may point into a fresh folder
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Changes made after the first release. Existing dev databases get them without a reseed. */
function migrate(db: DB) {
  const cols = (db.prepare("PRAGMA table_info(moments)").all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("assist_of")) db.exec("ALTER TABLE moments ADD COLUMN assist_of TEXT REFERENCES moments(id) DEFERRABLE INITIALLY DEFERRED");
  db.exec("CREATE INDEX IF NOT EXISTS moments_assist_of ON moments(assist_of)");
  db.prepare("UPDATE games SET video_url = ? WHERE video_url = ?").run(SAMPLE_VIDEO, DEAD_SAMPLE_VIDEO);
}
