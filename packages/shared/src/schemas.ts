import { z } from "zod";
import { MOMENT_TYPES } from "./types";

// Request bodies. Validated on the server; the apps reuse the inferred types.

export const momentType = z.enum(MOMENT_TYPES);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a #rrggbb colour");

export const createTeamBody = z.object({
  name: z.string().min(1),
  primaryColor: hexColor.default("#2563eb"),
  logoUrl: z.string().url().nullish(),
});
export const updateTeamBody = createTeamBody.partial();

export const createUserBody = z.object({
  name: z.string().min(1),
  role: z.enum(["player", "coach"]),
  jersey: z.number().int().min(0).max(99).nullish(),
  position: z.string().nullish(),
  teamId: z.string().optional(),
});

export const addMemberBody = z.object({ userId: z.string() });

export const createGameBody = z.object({
  homeTeamId: z.string(),
  awayTeamId: z.string(),
  date: z.string(),
  score: z.tuple([z.number().int().min(0), z.number().int().min(0)]),
  videoUrl: z.string().url(),
});

export const createMomentBody = z.object({
  teamId: z.string(),
  type: momentType,
  startSec: z.number().min(0),
  endSec: z.number().min(0).optional(),
  playerId: z.string().nullable(),
  assistById: z.string().nullish(),
});

/** Admin can edit everything; coaches are limited to the "fix" fields (enforced in the route). */
export const updateMomentBody = z.object({
  type: momentType.optional(),
  startSec: z.number().min(0).optional(),
  endSec: z.number().min(0).optional(),
  playerId: z.string().nullable().optional(),
  assistById: z.string().nullable().optional(),
  status: z.enum(["auto", "fixed", "wrong"]).optional(),
});
export const COACH_FIX_FIELDS = ["type", "playerId", "assistById", "status"] as const;

export const createNoteBody = z.object({
  text: z.string().min(1).max(2000),
  audience: z.union([z.literal("team"), z.object({ playerId: z.string() })]),
});

export const configBody = z.object({
  playerMomentTypes: z.array(momentType).optional(),
  features: z
    .object({
      playerStats: z.boolean(),
      notesToPlayers: z.boolean(),
      clipDownload: z.boolean(),
    })
    .partial()
    .optional(),
});

export type CreateTeamBody = z.infer<typeof createTeamBody>;
export type CreateUserBody = z.infer<typeof createUserBody>;
export type CreateGameBody = z.infer<typeof createGameBody>;
export type CreateMomentBody = z.infer<typeof createMomentBody>;
export type UpdateMomentBody = z.infer<typeof updateMomentBody>;
export type CreateNoteBody = z.infer<typeof createNoteBody>;
export type ConfigBody = z.infer<typeof configBody>;
