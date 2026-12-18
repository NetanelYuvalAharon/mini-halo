import { describe, expect, it } from "vitest";
import { contrast, readableOn } from "./contrast";

describe("readableOn", () => {
  it("matches known WCAG ratios", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 1);
  });
  it("keeps white on dark colours and switches to black on light ones", () => {
    expect(readableOn("#e11d48")).toBe("#ffffff"); // Hawks
    expect(readableOn("#ca8a04")).toBe("#000000"); // Lions
  });
  it("is at least 4.5:1 for any colour an admin can pick", () => {
    for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
      const hex = "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
      expect(contrast(hex, readableOn(hex))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
