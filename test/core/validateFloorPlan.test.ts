import { describe, expect, it } from "vitest";
import { floorHasDefects, validateFloorPlan } from "../../src/core/validateFloorPlan";
import type { Edge, FloorPlan } from "../../src/core/types";
import { samplePlan } from "./fixtures";

function codes(plan: FloorPlan): Array<[string, string]> {
  return validateFloorPlan(plan)
    .map((d) => [d.code, d.subjectId] as [string, string])
    .sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
}

describe("validateFloorPlan (6.11)", () => {
  it("reports no defects for a consistent plan", () => {
    expect(validateFloorPlan(samplePlan())).toEqual([]);
  });

  it("reports an isolated node", () => {
    const base = samplePlan();
    const plan = {
      ...base,
      nodes: [...base.nodes, { id: "n-lonely", floorId: "f-2f", kind: "junction" as const, bayName: null, x: 9, y: 9, sortOrder: 9 }],
    };
    expect(codes(plan)).toEqual([["ISOLATED_NODE", "n-lonely"]]);
  });

  it("reports bays that cannot reach any exit, even when exits are closed", () => {
    const base = samplePlan();
    // Remove the link between bay 01 and bay 02: bay 01 can no longer reach the north exit.
    // Bay 02 still reaches it through its own edge.
    const plan = { ...base, edges: base.edges.filter((e: Edge) => e.id !== "e2") };
    expect(codes(plan)).toEqual([["UNREACHABLE_BAY", "n-b01"]]);
    // Closing the exit does not count as a structural defect (exit state is not part of the plan).
    const closed = samplePlan({ exitStatuses: [{ nodeId: "n-exit-n", available: false, changedAt: 1 }] });
    expect(validateFloorPlan(closed)).toEqual([]);
  });

  it("reports a room that is not on a bay", () => {
    const plan = samplePlan({
      rooms: [
        ...samplePlan().rooms,
        { id: "r-x", nodeId: "n-eh", roomNumber: "900", side: "left", sortOrder: 9 },
        { id: "r-y", nodeId: "n-missing", roomNumber: "901", side: "left", sortOrder: 10 },
      ],
    });
    expect(codes(plan)).toEqual([
      ["ROOM_NOT_ON_BAY", "r-x"],
      ["ROOM_NOT_ON_BAY", "r-y"],
    ]);
  });

  it("reports a duplicate room number once", () => {
    const plan = samplePlan({
      rooms: [...samplePlan().rooms, { id: "r-dup", nodeId: "n-b02", roomNumber: "201", side: "right", sortOrder: 9 }],
    });
    expect(codes(plan)).toEqual([["DUPLICATE_ROOM_NUMBER", "201"]]);
  });

  it("reports a marker whose facing runs along the corridor", () => {
    const plan = samplePlan({
      markers: [{ id: "M-1", nodeId: "n-b01", facingDeg: 0, retired: false }],
    });
    expect(codes(plan)).toEqual([["MARKER_ORIENTATION_INVALID", "M-1"]]);
  });

  it("does not check retired or orphaned markers for orientation", () => {
    const plan = samplePlan({
      markers: [
        { id: "M-R", nodeId: "n-b01", facingDeg: 0, retired: true },
        { id: "M-O", nodeId: "n-missing", facingDeg: 0, retired: false },
      ],
    });
    expect(validateFloorPlan(plan)).toEqual([]);
  });

  it("reports an edge whose bearing differs by 45 degrees or more from its coordinates", () => {
    const base = samplePlan();
    const plan = { ...base, edges: base.edges.map((e: Edge) => (e.id === "e1" ? { ...e, bearingDeg: 90 } : e)) };
    expect(codes(plan)).toEqual([["EDGE_BEARING_MISMATCH", "e1"]]);
  });

  it("accepts an edge bearing within 45 degrees of its coordinates", () => {
    const base = samplePlan();
    const plan = { ...base, edges: base.edges.map((e: Edge) => (e.id === "e1" ? { ...e, bearingDeg: 40 } : e)) };
    expect(validateFloorPlan(plan)).toEqual([]);
  });

  it("reports the floor of each defect and tells whether a floor has defects", () => {
    const base = samplePlan();
    const plan = {
      ...base,
      floors: [...base.floors, { id: "f-3f", label: "3F", sortOrder: 3 }],
      nodes: [...base.nodes, { id: "n-3-lonely", floorId: "f-3f", kind: "junction" as const, bayName: null, x: 0, y: 0, sortOrder: 1 }],
    };
    const defects = validateFloorPlan(plan);
    expect(defects).toEqual([expect.objectContaining({ code: "ISOLATED_NODE", subjectId: "n-3-lonely", floorId: "f-3f" })]);
    expect(floorHasDefects(plan, "f-3f")).toBe(true);
    expect(floorHasDefects(plan, "f-2f")).toBe(false);
  });
});
