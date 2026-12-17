import { describe, expect, it } from "vitest";
import { stepIndex } from "./useTimelineKeys";

describe("stepIndex (j/k)", () => {
  it("starts at the first moment when nothing is selected", () => {
    expect(stepIndex(-1, 5, 1)).toBe(0);
    expect(stepIndex(-1, 5, -1)).toBe(0);
  });
  it("moves one step and stops at both ends", () => {
    expect(stepIndex(2, 5, 1)).toBe(3);
    expect(stepIndex(2, 5, -1)).toBe(1);
    expect(stepIndex(4, 5, 1)).toBe(4);
    expect(stepIndex(0, 5, -1)).toBe(0);
  });
  it("returns -1 for an empty list", () => {
    expect(stepIndex(-1, 0, 1)).toBe(-1);
  });
});
