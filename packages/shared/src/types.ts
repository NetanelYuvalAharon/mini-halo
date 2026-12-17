// Domain model. Started from the assignment's suggested model; changes are marked CHANGED.

export const MOMENT_TYPES = ["made_shot", "assist", "rebound"] as const;
export type MomentType = (typeof MOMENT_TYPES)[number];

export type Role = "player" | "coach" | "admin";

export interface User {
  id: string;
  name: string;
  role: Role;
  teamIds: string[]; // stored as a memberships table on the server
  jersey?: number | null;
  position?: string | null; // CHANGED: the spec asks for position on athletes
}

export interface Team {
  id: string;
  name: string;
  primaryColor: string;
  logoUrl?: string | null;
}

export interface Game {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  date: string; // ISO date
  score: [number, number]; // [home, away]
  videoUrl: string;
}

export type MomentStatus = "auto" | "fixed" | "wrong";

export interface Moment {
  id: string;
  gameId: string;
  teamId: string;
  type: MomentType;
  startSec: number;
  endSec: number; // CHANGED: reels and clip download need a clip end
  playerId: string | null;
  assistById?: string | null;
  status: MomentStatus;
  fixedBy?: string | null;
  updatedAt: string; // CHANGED: lets clients detect stale edits
  assistOf?: string | null; // CHANGED: on an assist moment, the made shot it belongs to (kept in step by the API)
}

export type NoteAudience = "team" | { playerId: string };

export interface Note {
  id: string;
  momentId: string;
  authorId: string;
  text: string;
  audience: NoteAudience;
  createdAt: string; // CHANGED
}

export interface HaloFeatures {
  playerStats: boolean;
  notesToPlayers: boolean;
  clipDownload: boolean;
}

/** Stored config. A team row holds only the fields it overrides. */
export interface HaloConfigData {
  playerMomentTypes?: MomentType[];
  features?: Partial<HaloFeatures>;
}

export interface EffectiveConfig {
  playerMomentTypes: MomentType[];
  features: HaloFeatures;
}

export interface AuditEntry {
  id: string;
  actorId: string;
  action: string; // e.g. "config.update", "moment.fix"
  entity: string;
  entityId: string;
  before: unknown;
  after: unknown;
  at: string;
}

/** Server-sent events. teamId null = global (all clients). */
export type HaloEvent =
  | { type: "config.changed"; teamId: string | null }
  | { type: "team.changed"; teamId: string }
  | { type: "moment.changed"; teamId: string; gameId: string; momentId: string }
  | { type: "note.changed"; teamId: string; momentId: string }
  | { type: "game.changed"; teamId: string | null; gameId: string };

export interface PlayerGameStats {
  playerId: string;
  gameId: string;
  madeShots: number;
  assists: number;
  rebounds: number;
}
