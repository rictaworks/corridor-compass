import { describe, expect, it } from "vitest";
import { guideToElevator } from "../../src/core/guideToElevator";
import type { FloorPlan } from "../../src/core/types";
import { samplePlan } from "./fixtures";

describe("guideToElevator (G-04)", () => {
  it("guides from the marker to the elevator hall on the same floor", () => {
    expect(guideToElevator("M-1", samplePlan())).toEqual({
      ok: true,
      value: {
        parts: [
          { kind: "FIRST_STEP", value: "left" },
          { kind: "STRAIGHT", value: { bays: 0, meters: 5 } },
          { kind: "ELEVATOR_HALL" },
        ],
        totalM: 5,
      },
    });
  });

  it("returns only the elevator hall part when the marker is at the hall", () => {
    const base = samplePlan();
    const plan: FloorPlan = { ...base, markers: [{ id: "M-EH", nodeId: "n-eh", facingDeg: 270, retired: false }] };
    expect(guideToElevator("M-EH", plan)).toEqual({ ok: true, value: { parts: [{ kind: "ELEVATOR_HALL" }], totalM: 0 } });
  });

  it("returns NO_ELEVATOR_HALL when the floor has none", () => {
    const base = samplePlan();
    const plan: FloorPlan = {
      ...base,
      nodes: base.nodes.filter((n) => n.kind !== "elevator_hall"),
      edges: base.edges.filter((e) => e.fromNodeId !== "n-eh" && e.toNodeId !== "n-eh"),
    };
    expect(guideToElevator("M-1", plan)).toEqual({ ok: false, error: "NO_ELEVATOR_HALL" });
  });

  it("passes marker errors through", () => {
    expect(guideToElevator("M-RETIRED", samplePlan())).toEqual({ ok: false, error: "MARKER_RETIRED" });
  });
});
