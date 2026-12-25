import { describe, expect, it } from "vitest";
import { guideToRoom } from "../../src/core/guideToRoom";
import type { FloorPlan } from "../../src/core/types";
import { samplePlan } from "./fixtures";

// Marker M-1 is at bay 01 (node n-b01), facing west (270).

describe("guideToRoom (6.8)", () => {
  it("guides to a room on a later bay with the walker's side and bay name", () => {
    expect(guideToRoom("M-1", "203", samplePlan())).toEqual({
      ok: true,
      value: {
        parts: [
          { kind: "FIRST_STEP", value: "right" },
          { kind: "STRAIGHT", value: { bays: 1, meters: 5 } },
          { kind: "ROOM", value: { side: "left", bayName: "Bay 02" } },
        ],
        totalM: 5,
      },
    });
  });

  it("returns only the side when the room is on the marker's own bay", () => {
    expect(guideToRoom("M-1", "202", samplePlan())).toEqual({
      ok: true,
      value: { parts: [{ kind: "SAME_BAY", value: { side: "right", bayName: "Bay 01" } }], totalM: 0 },
    });
  });

  it("passes through resolve and find errors unchanged", () => {
    expect(guideToRoom("M-1", "", samplePlan())).toEqual({ ok: false, error: "EMPTY_INPUT" });
    expect(guideToRoom("M-1", "2!1", samplePlan())).toEqual({ ok: false, error: "INVALID_FORMAT" });
    expect(guideToRoom("M-1", "999", samplePlan())).toEqual({ ok: false, error: "ROOM_NOT_FOUND" });
    expect(guideToRoom("M-RETIRED", "202", samplePlan())).toEqual({ ok: false, error: "MARKER_RETIRED" });
  });

  it("returns NO_ROUTE when the room is cut off", () => {
    const plan = samplePlan();
    const cut: FloorPlan = { ...plan, edges: plan.edges.filter((e) => e.id !== "e2") };
    expect(guideToRoom("M-1", "203", cut)).toEqual({ ok: false, error: "NO_ROUTE" });
  });

  it("guides to the elevator hall and then announces the floor for a room on another floor", () => {
    const base = samplePlan();
    const plan: FloorPlan = {
      ...base,
      floors: [...base.floors, { id: "f-3f", label: "3F", sortOrder: 3 }],
      nodes: [...base.nodes, { id: "n-3-b01", floorId: "f-3f", kind: "bay", bayName: "3F Bay 01", x: 0, y: 5, sortOrder: 9 }],
      rooms: [...base.rooms, { id: "r-301", nodeId: "n-3-b01", roomNumber: "301", side: "left", sortOrder: 9 }],
    };
    expect(guideToRoom("M-1", "301", plan)).toEqual({
      ok: true,
      value: {
        parts: [
          { kind: "FIRST_STEP", value: "left" },
          { kind: "STRAIGHT", value: { bays: 0, meters: 5 } },
          { kind: "FLOOR_CHANGE", value: "3F" },
        ],
        totalM: 5,
      },
    });
  });

  it("returns NO_ELEVATOR_HALL when the marker floor has none", () => {
    const base = samplePlan();
    const plan: FloorPlan = {
      ...base,
      floors: [...base.floors, { id: "f-3f", label: "3F", sortOrder: 3 }],
      nodes: [...base.nodes.filter((n) => n.kind !== "elevator_hall"), { id: "n-3-b01", floorId: "f-3f", kind: "bay", bayName: "3F Bay 01", x: 0, y: 5, sortOrder: 9 }],
      edges: base.edges.filter((e) => e.fromNodeId !== "n-eh" && e.toNodeId !== "n-eh"),
      rooms: [...base.rooms, { id: "r-301", nodeId: "n-3-b01", roomNumber: "301", side: "left", sortOrder: 9 }],
    };
    expect(guideToRoom("M-1", "301", plan)).toEqual({ ok: false, error: "NO_ELEVATOR_HALL" });
  });
});
