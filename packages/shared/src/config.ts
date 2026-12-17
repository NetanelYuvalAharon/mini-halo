import { MOMENT_TYPES, type EffectiveConfig, type HaloConfigData } from "./types";

export const DEFAULT_CONFIG: EffectiveConfig = {
  playerMomentTypes: [...MOMENT_TYPES],
  features: { playerStats: true, notesToPlayers: true, clipDownload: false },
};

/**
 * Effective config = defaults <- global <- team, field by field.
 * Only fields that are explicitly present override (false is a real value).
 */
export function mergeConfig(
  global: HaloConfigData | null | undefined,
  team: HaloConfigData | null | undefined,
): EffectiveConfig {
  const layers = [global, team].filter(Boolean) as HaloConfigData[];
  const out: EffectiveConfig = {
    playerMomentTypes: [...DEFAULT_CONFIG.playerMomentTypes],
    features: { ...DEFAULT_CONFIG.features },
  };
  for (const layer of layers) {
    if (layer.playerMomentTypes !== undefined) out.playerMomentTypes = [...layer.playerMomentTypes];
    if (layer.features) {
      for (const [k, v] of Object.entries(layer.features)) {
        if (typeof v === "boolean") out.features[k as keyof EffectiveConfig["features"]] = v;
      }
    }
  }
  return out;
}
