// Deterministic seed: 3 teams, 24 games (16 per team), ~48 moments per game.
// Three teams (not two) so "another team's game" is testable: every team has games it is NOT in.
import type { DB } from "./db";

export const SAMPLE_VIDEO = "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";
const VIDEO_LENGTH_SEC = 596;

function rng(seed: number) {
  // mulberry32
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEAMS = [
  { id: "t-hawks", name: "Tel Aviv Hawks", color: "#e11d48", slug: "hawks" },
  { id: "t-waves", name: "Haifa Waves", color: "#0284c7", slug: "waves" },
  { id: "t-lions", name: "Jerusalem Lions", color: "#ca8a04", slug: "lions" },
];
const FIRST = ["Noa", "Ari", "Maya", "Eli", "Dana", "Yoni", "Tal", "Omer", "Lior", "Shira", "Gil", "Roni", "Amit", "Yael", "Ido", "Neta", "Ben", "Hila"];
const POSITIONS = ["PG", "SG", "SF", "PF", "C", "SF"];
const COACHES = ["Coach Avi", "Coach Michal", "Coach Dror"];

const GAMES: [string, string, string, string][] = [
  // id, home, away, date
  ["g-1", "t-hawks", "t-waves", "2026-10-04"],
  ["g-2", "t-lions", "t-hawks", "2026-10-11"],
  ["g-3", "t-hawks", "t-lions", "2026-10-25"],
  ["g-4", "t-waves", "t-lions", "2026-11-01"],
  ["g-5", "t-lions", "t-waves", "2026-11-15"],
  ["g-6", "t-waves", "t-hawks", "2026-11-29"],
  // Earlier in the season: 18 more games (24 total, 16 per team) so Admin is shown at the
  // spec's "20+ games" scale. Appended after g-1..g-6 so the rng gives those the same moments.
  ...earlierSeason(),
];

function earlierSeason(): [string, string, string, string][] {
  const pairs = [["t-hawks", "t-waves"], ["t-lions", "t-hawks"], ["t-waves", "t-lions"]];
  return Array.from({ length: 18 }, (_, i) => {
    const [a, b] = pairs[i % 3];
    const [home, away] = Math.floor(i / 3) % 2 ? [b, a] : [a, b];
    const day = new Date(Date.UTC(2026, 3, 5 + i * 9)); // every 9 days from 5 Apr 2026
    return [`g-${7 + i}`, home, away, day.toISOString().slice(0, 10)];
  });
}

export function seed(db: DB) {
  const rand = rng(42);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const now = "2026-12-01T10:00:00.000Z";

  const insTeam = db.prepare("INSERT INTO teams (id, name, primary_color, logo_url) VALUES (?, ?, ?, NULL)");
  const insUser = db.prepare("INSERT INTO users (id, name, role, jersey, position) VALUES (?, ?, ?, ?, ?)");
  const insMember = db.prepare("INSERT INTO memberships (user_id, team_id) VALUES (?, ?)");
  const insGame = db.prepare(
    "INSERT INTO games (id, home_team_id, away_team_id, date, home_score, away_score, video_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const insMoment = db.prepare(
    `INSERT INTO moments (id, game_id, team_id, type, start_sec, end_sec, player_id, assist_by_id, status, fixed_by, updated_at, assist_of)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'auto', NULL, ?, ?)`,
  );
  const insNote = db.prepare(
    "INSERT INTO notes (id, moment_id, author_id, text, audience_player_id, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const insConfig = db.prepare("INSERT INTO config (scope, data) VALUES (?, ?)");

  db.transaction(() => {
    insUser.run("u-admin", "Ada Admin", "admin", null, null);

    const roster: Record<string, string[]> = {};
    TEAMS.forEach((t, ti) => {
      insTeam.run(t.id, t.name, t.color);
      const coachId = `c-${t.slug}`;
      insUser.run(coachId, COACHES[ti], "coach", null, null);
      insMember.run(coachId, t.id);
      roster[t.id] = [];
      for (let i = 0; i < 6; i++) {
        const id = `p-${t.slug}-${i + 1}`;
        insUser.run(id, `${FIRST[ti * 6 + i]} ${t.name.split(" ").pop()}`, "player", 4 + i * 3 + ti, POSITIONS[i]);
        insMember.run(id, t.id);
        roster[t.id].push(id);
      }
    });

    let mid = 0;
    for (const [gid, home, away, date] of GAMES) {
      const score = { [home]: 0, [away]: 0 };
      type Seeded = { teamId: string; type: string; start: number; player: string; assist: string | null; shot?: Seeded; id?: string };
      const moments: Seeded[] = [];
      for (const teamId of [home, away]) {
        for (let k = 0; k < 24; k++) {
          const start = Math.round((5 + rand() * (VIDEO_LENGTH_SEC - 20)) * 10) / 10;
          const player = pick(roster[teamId]);
          if (rand() < 0.55) {
            const assister = rand() < 0.6 ? pick(roster[teamId].filter((p) => p !== player)) : null;
            const shot: Seeded = { teamId, type: "made_shot", start, player, assist: assister };
            moments.push(shot);
            score[teamId] += rand() < 0.3 ? 3 : 2;
            // detection pipelines tag the pass as its own moment, at the same time
            if (assister) moments.push({ teamId, type: "assist", start: Math.max(0, start - 1.5), player: assister, assist: null, shot });
          } else {
            moments.push({ teamId, type: "rebound", start, player, assist: null });
          }
        }
      }
      // real-looking final scores: add free-throw-ish points the clips don't cover
      insGame.run(gid, home, away, date, score[home] + 40 + Math.floor(rand() * 15), score[away] + 40 + Math.floor(rand() * 15), SAMPLE_VIDEO);
      moments.sort((a, b) => a.start - b.start);
      for (const m of moments) m.id = `m-${++mid}`; // ids in time order, as before
      for (const m of moments) {
        insMoment.run(m.id, gid, m.teamId, m.type, m.start, Math.min(VIDEO_LENGTH_SEC, m.start + 8), m.player, m.assist, now, m.shot?.id ?? null);
      }
    }

    // a few coach notes: one to the team, one to a single player
    const firstHawksShot = db
      .prepare("SELECT id, player_id FROM moments WHERE game_id = 'g-1' AND team_id = 't-hawks' AND type = 'made_shot' ORDER BY start_sec LIMIT 1")
      .get() as { id: string; player_id: string };
    insNote.run("n-1", firstHawksShot.id, "c-hawks", "Great spacing on this one, everyone watch it.", null, now);
    insNote.run("n-2", firstHawksShot.id, "c-hawks", "Your release is quicker here. Keep it.", firstHawksShot.player_id, now);

    insConfig.run("global", JSON.stringify({
      playerMomentTypes: ["made_shot", "assist", "rebound"],
      features: { playerStats: true, notesToPlayers: true, clipDownload: false },
    }));
  })();
}

export const SEED_USERS = {
  admin: "u-admin",
  hawksCoach: "c-hawks",
  hawksPlayer: "p-hawks-1",
  wavesCoach: "c-waves",
  wavesPlayer: "p-waves-1",
};
