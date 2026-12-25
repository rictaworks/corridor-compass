import { describe, expect, it } from "vitest";
import { guideToExit } from "../../src/core/guideToExit";
import { samplePlan } from "./fixtures";

// Marker M-1 is at bay 01, facing west. The north exit is three edges away.

describe("guideToExit (6.9)", () => {
  it("guides to the usable exit and gives the last change time", () => {
    expect(guideToExit("M-1", samplePlan())).toEqual({
      ok: true,
      value: {
        parts: [
          { kind: "FIRST_STEP", value: "right" },
          { kind: "STRAIGHT", value: { bays: 1, meters: 10 } },
          { kind: "EXIT", value: "n-exit-n" },
          { kind: "LAST_CHANGED", value: 0 },
        ],
        totalM: 10,
      },
    });
  });

  it("chooses the nearest usable exit", () => {
    const base = samplePlan();
    const plan = {
      ...base,
      nodes: [...base.nodes, { id: "n-exit-s", floorId: "f-2f", kind: "exit" as const, bayName: null, x: 0, y: -2, sortOrder: 0 }],
      // 7 m from the marker (5 m to the hall, 2 m to this exit) versus 10 m to the north exit.
      edges: [...base.edges, { id: "e-s", floorId: "f-2f", fromNodeId: "n-eh", toNodeId: "n-exit-s", lengthM: 2, bearingDeg: 180, baysCrossed: 0 }],
      exitStatuses: [...base.exitStatuses, { nodeId: "n-exit-s", available: true, changedAt: 7 }],
    };
    const result = guideToExit("M-1", plan);
    expect(result.ok && result.value.parts.at(-2)).toEqual({ kind: "EXIT", value: "n-exit-s" });
  });

  it("returns EXIT_UNAVAILABLE when no exit is usable", () => {
    const plan = samplePlan({ exitStatuses: [{ nodeId: "n-exit-n", available: false, changedAt: 3 }] });
    expect(guideToExit("M-1", plan)).toEqual({ ok: false, error: "EXIT_UNAVAILABLE" });
  });

  it("returns EXIT_UNAVAILABLE when an exit has no status row", () => {
    expect(guideToExit("M-1", samplePlan({ exitStatuses: [] }))).toEqual({ ok: false, error: "EXIT_UNAVAILABLE" });
  });

  it("passes marker errors through", () => {
    expect(guideToExit("M-RETIRED", samplePlan())).toEqual({ ok: false, error: "MARKER_RETIRED" });
  });
});
