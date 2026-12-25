import { describe, expect, it } from "vitest";
import { relativeTurn, firstStepTurn } from "../../src/core/relativeTurn";

describe("relativeTurn (6.6)", () => {
  it.each([
    [0, 0, "front"],
    [0, 44, "front"],
    [0, 315, "front"],
    [0, 359, "front"],
    [0, 45, "right"],
    [0, 90, "right"],
    [0, 134, "right"],
    [0, 135, "back"],
    [0, 180, "back"],
    [0, 224, "back"],
    [0, 225, "left"],
    [0, 270, "left"],
    [0, 314, "left"],
    [350, 10, "front"],
    [10, 350, "front"],
    [90, 0, "left"],
  ])("base %i, move %i gives %s", (base, move, expected) => {
    expect(relativeTurn(base, move)).toBe(expected);
  });
});

describe("firstStepTurn (6.6 step 4)", () => {
  it("returns left or right for a corridor direction at the marker", () => {
    // Reader faces south (180); the corridor runs east (90) or west (270) from it.
    expect(firstStepTurn(180, 90)).toEqual({ ok: true, value: "left" });
    expect(firstStepTurn(180, 270)).toEqual({ ok: true, value: "right" });
  });

  it("returns MARKER_ORIENTATION_INVALID when the first step is front or back", () => {
    expect(firstStepTurn(180, 0)).toEqual({ ok: false, error: "MARKER_ORIENTATION_INVALID" });
    expect(firstStepTurn(180, 180)).toEqual({ ok: false, error: "MARKER_ORIENTATION_INVALID" });
  });
});
