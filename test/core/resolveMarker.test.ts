import { describe, expect, it } from "vitest";
import { resolveMarker } from "../../src/core/resolveMarker";
import { samplePlan } from "./fixtures";

describe("resolveMarker (6.2)", () => {
  it("returns the marker with its node, facing, bay name, and floor", () => {
    const result = resolveMarker("M-1", samplePlan());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.markerId).toBe("M-1");
    expect(result.value.nodeId).toBe("n-b01");
    expect(result.value.facingDeg).toBe(270);
    expect(result.value.bayName).toBe("Bay 01");
    expect(result.value.floorId).toBe("f-2f");
  });

  it("returns MARKER_NOT_FOUND for an unknown ID", () => {
    expect(resolveMarker("nope", samplePlan())).toEqual({ ok: false, error: "MARKER_NOT_FOUND" });
  });

  it("returns MARKER_RETIRED for a retired marker", () => {
    expect(resolveMarker("M-RETIRED", samplePlan())).toEqual({ ok: false, error: "MARKER_RETIRED" });
  });

  it("returns MARKER_ORPHANED when its node is missing from the plan", () => {
    expect(resolveMarker("M-ORPHAN", samplePlan())).toEqual({ ok: false, error: "MARKER_ORPHANED" });
  });

  it("checks not-found before retired, retired before orphaned", () => {
    const plan = samplePlan({
      markers: [{ id: "X", nodeId: "n-missing", facingDeg: 0, retired: true }],
    });
    expect(resolveMarker("X", plan)).toEqual({ ok: false, error: "MARKER_RETIRED" });
  });
});
