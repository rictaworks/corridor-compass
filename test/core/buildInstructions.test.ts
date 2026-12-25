import { describe, expect, it } from "vitest";
import { buildInstructions } from "../../src/core/buildInstructions";
import type { Edge, FloorPlan, Node } from "../../src/core/types";
import { samplePlan } from "./fixtures";

const WEST_FACING = 270; // corridor runs north: first step is to the reader's right (6.6)

describe("buildInstructions (6.7)", () => {
  it("builds the first step, one straight run with bays and rounded metres", () => {
    const result = buildInstructions({ nodeIds: ["n-eh", "n-b01", "n-b02"], edgeIds: ["e1", "e2"], totalM: 10 }, samplePlan(), WEST_FACING);
    expect(result).toEqual({
      ok: true,
      value: [
        { kind: "FIRST_STEP", value: "right" },
        { kind: "STRAIGHT", value: { bays: 2, meters: 10 } },
      ],
    });
  });

  it("rounds straight-run metres to the nearest 5 m", () => {
    const p = withEdgeLength(7);
    const seven = buildInstructions({ nodeIds: ["n-eh", "n-b01"], edgeIds: ["e1"], totalM: 7 }, p, WEST_FACING);
    expect(seven).toEqual({ ok: true, value: [{ kind: "FIRST_STEP", value: "right" }, { kind: "STRAIGHT", value: { bays: 1, meters: 5 } }] });
    const eight = buildInstructions({ nodeIds: ["n-eh", "n-b01"], edgeIds: ["e1"], totalM: 8 }, withEdgeLength(8), WEST_FACING);
    expect(eight).toEqual({ ok: true, value: [{ kind: "FIRST_STEP", value: "right" }, { kind: "STRAIGHT", value: { bays: 1, meters: 10 } }] });
  });

  it("inserts a landmark passed on the run, after the straight part", () => {
    const p = samplePlan({
      landmarks: [{ id: "lm1", nodeId: "n-b01", name: "Flower table" }],
    });
    const result = buildInstructions({ nodeIds: ["n-eh", "n-b01", "n-b02"], edgeIds: ["e1", "e2"], totalM: 10 }, p, WEST_FACING);
    expect(result).toEqual({
      ok: true,
      value: [
        { kind: "FIRST_STEP", value: "right" },
        { kind: "STRAIGHT", value: { bays: 2, meters: 10 } },
        { kind: "LANDMARK", value: "Flower table" },
      ],
    });
  });

  it("adds a turn part when the direction changes to the left or right", () => {
    const p = turningPlan(90); // east at the far end: a right turn from north
    const result = buildInstructions({ nodeIds: ["A", "B", "C"], edgeIds: ["e-ab", "e-bc"], totalM: 10 }, p, WEST_FACING);
    expect(result).toEqual({
      ok: true,
      value: [
        { kind: "FIRST_STEP", value: "right" },
        { kind: "STRAIGHT", value: { bays: 0, meters: 5 } },
        { kind: "TURN", value: "right" },
        { kind: "STRAIGHT", value: { bays: 0, meters: 5 } },
      ],
    });
  });

  it("returns PATH_REVERSAL when the path turns back on itself", () => {
    const p = turningPlan(180);
    expect(buildInstructions({ nodeIds: ["A", "B", "C"], edgeIds: ["e-ab", "e-bc"], totalM: 10 }, p, WEST_FACING)).toEqual({
      ok: false,
      error: "PATH_REVERSAL",
    });
  });

  it("returns MARKER_ORIENTATION_INVALID when the first step is along the marker's facing", () => {
    expect(buildInstructions({ nodeIds: ["n-eh", "n-b01"], edgeIds: ["e1"], totalM: 5 }, samplePlan(), 180)).toEqual({
      ok: false,
      error: "MARKER_ORIENTATION_INVALID",
    });
  });

  it("returns an empty list for a zero-length path", () => {
    expect(buildInstructions({ nodeIds: ["n-b01"], edgeIds: [], totalM: 0 }, samplePlan(), WEST_FACING)).toEqual({ ok: true, value: [] });
  });
});

function withEdgeLength(lengthM: number): FloorPlan {
  const base = samplePlan();
  return {
    ...base,
    edges: base.edges.map((e: Edge) => (e.id === "e1" ? { ...e, lengthM } : e)),
  };
}

// Corridor: A (0,0) -> B (0,5) northward, then B -> C in bearing `secondBearing`.
function turningPlan(secondBearing: number): FloorPlan {
  const nodes: Node[] = [
    { id: "A", floorId: "f-2f", kind: "junction", bayName: null, x: 0, y: 0, sortOrder: 1 },
    { id: "B", floorId: "f-2f", kind: "junction", bayName: null, x: 0, y: 5, sortOrder: 2 },
    { id: "C", floorId: "f-2f", kind: "junction", bayName: null, x: 0, y: 10, sortOrder: 3 },
  ];
  const edges: Edge[] = [
    { id: "e-ab", floorId: "f-2f", fromNodeId: "A", toNodeId: "B", lengthM: 5, bearingDeg: 0, baysCrossed: 0 },
    { id: "e-bc", floorId: "f-2f", fromNodeId: "B", toNodeId: "C", lengthM: 5, bearingDeg: secondBearing, baysCrossed: 0 },
  ];
  return { floors: [{ id: "f-2f", label: "2F", sortOrder: 2 }], nodes, edges, rooms: [], landmarks: [], markers: [], exitStatuses: [] };
}
