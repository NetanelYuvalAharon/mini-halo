import { describe, expect, it } from "vitest";
import { mergeConfig, DEFAULT_CONFIG } from "./config";

describe("mergeConfig", () => {
  it("falls back to defaults", () => {
    expect(mergeConfig(null, null)).toEqual(DEFAULT_CONFIG);
  });

  it("team overrides global field by field", () => {
    const eff = mergeConfig(
      { playerMomentTypes: ["made_shot"], features: { playerStats: true, clipDownload: true } },
      { features: { playerStats: false } },
    );
    expect(eff.playerMomentTypes).toEqual(["made_shot"]); // inherited from global
    expect(eff.features.playerStats).toBe(false); // team override
    expect(eff.features.clipDownload).toBe(true); // inherited
  });

  it("treats false and [] as real values, not missing", () => {
    const eff = mergeConfig({ features: { notesToPlayers: false } }, { playerMomentTypes: [] });
    expect(eff.features.notesToPlayers).toBe(false);
    expect(eff.playerMomentTypes).toEqual([]);
  });
});
