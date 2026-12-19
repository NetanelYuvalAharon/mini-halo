// Every permission rule lives here, as pure functions. Routes call these; the UI only mirrors them.
// Keeping them pure makes them easy to unit-test and easy to point at in the review.
import { COACH_FIX_FIELDS, type EffectiveConfig, type Game, type HaloEvent, type Moment, type MomentType, type Note, type User } from "@halo/shared";
import { HTTPException } from "hono/http-exception";

export const isAdmin = (u: User) => u.role === "admin";
export const isCoach = (u: User) => u.role === "coach";
export const isPlayer = (u: User) => u.role === "player";
export const memberOf = (u: User, teamId: string) => u.teamIds.includes(teamId);

export function forbid(msg = "Forbidden"): never {
  throw new HTTPException(403, { message: msg });
}
export function notFound(msg = "Not found"): never {
  throw new HTTPException(404, { message: msg });
}
export function ensure(cond: unknown, msg?: string): asserts cond {
  if (!cond) forbid(msg);
}

/** Teams whose games the user can list. undefined = all (admin). */
export const visibleTeamIds = (u: User): string[] | undefined => (isAdmin(u) ? undefined : u.teamIds);

export const canViewTeam = (u: User, teamId: string) => isAdmin(u) || memberOf(u, teamId);

export const canViewGame = (u: User, g: Game) =>
  isAdmin(u) || memberOf(u, g.homeTeamId) || memberOf(u, g.awayTeamId);

export interface MomentRule {
  teamId: string;
  types: MomentType[] | null; // null = all types
  excludeWrong: boolean;
}

/**
 * Which moments of a game the user may see, as SQL-ready rules.
 * ASSUMPTION: players and coaches see only their own team's moments, not the opponent's.
 * ASSUMPTION: players never see moments a coach marked "wrong".
 */
export function momentRules(u: User, teamIds: string[], configFor: (teamId: string) => EffectiveConfig): MomentRule[] {
  return teamIds
    .filter((t) => isAdmin(u) || memberOf(u, t))
    .map((teamId) =>
      isPlayer(u)
        ? { teamId, types: configFor(teamId).playerMomentTypes, excludeWrong: true }
        : { teamId, types: null, excludeWrong: false },
    );
}

export function canSeeMoment(u: User, m: Moment, cfg: EffectiveConfig) {
  if (isAdmin(u)) return true;
  if (!memberOf(u, m.teamId)) return false;
  if (isPlayer(u)) return m.status !== "wrong" && cfg.playerMomentTypes.includes(m.type);
  return true;
}

export const canFixMoment = (u: User, m: Moment) => isAdmin(u) || (isCoach(u) && memberOf(u, m.teamId));

/** Of the fields in an edit, the ones this user may not change. Coaches fix what a moment is, not where the clip sits. */
export const lockedMomentFields = (u: User, fields: string[]) =>
  isCoach(u) ? fields.filter((f) => !(COACH_FIX_FIELDS as readonly string[]).includes(f)) : [];

/** "My moments" is a player's own reel; coaches and admins don't have one. */
export const canViewMyMoments = (u: User) => isPlayer(u);

export const canWriteNote = (u: User, m: Moment) => isCoach(u) && memberOf(u, m.teamId);

export function canReadNote(u: User, n: Note, m: Moment, cfg: EffectiveConfig) {
  if (isAdmin(u)) return true;
  if (!memberOf(u, m.teamId)) return false;
  if (isCoach(u)) return true;
  if (!cfg.features.notesToPlayers) return false;
  return n.audience === "team" || n.audience.playerId === u.id;
}

/** Stats for one player on one team. */
export function canViewPlayerStats(u: User, playerId: string, teamId: string, cfg: EffectiveConfig) {
  if (isAdmin(u)) return true;
  if (!memberOf(u, teamId)) return false;
  if (isCoach(u)) return true;
  return u.id === playerId && cfg.features.playerStats;
}

/** Whether a moment type's count is shown in stats. Types Admin hides from players are hidden here too. */
export const canSeeStatType = (u: User, type: MomentType, cfg: EffectiveConfig) =>
  !isPlayer(u) || cfg.playerMomentTypes.includes(type);

/** The per-player game summary is a staff view. Which game and teams: canViewGame + summaryTeamIds. */
export const canViewSummaries = (u: User) => isCoach(u) || isAdmin(u);

/** Teams of a game whose summary the user gets: both for admin, only their own for a coach. */
export const summaryTeamIds = (u: User, g: Game) => [g.homeTeamId, g.awayTeamId].filter((t) => canViewTeam(u, t));

/**
 * Who gets a live-update event: global ones reach everyone, team ones only that team (and admins).
 * Events only say "what changed"; clients refetch through the permission-checked API.
 */
export const canReceiveEvent = (u: User, e: HaloEvent) => e.teamId === null || canViewTeam(u, e.teamId);

export const canManage = (u: User) => isAdmin(u); // teams, people, games, config
