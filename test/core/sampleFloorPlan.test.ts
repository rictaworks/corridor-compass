import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateFloorPlan } from "../../src/core/validateFloorPlan";
import type { FloorPlan } from "../../src/core/types";

// Converts the template JSON (snake_case, as stored) into the Domain Core model (camelCase).
function loadSample(): FloorPlan {
  const raw = JSON.parse(readFileSync(join(process.cwd(), "src", "web", "sample-corridor.json"), "utf8")) as {
    floors: Array<{ id: string; label: string; sort_order: number }>;
    nodes: Array<{ id: string; floor_id: string; kind: FloorPlan["nodes"][number]["kind"]; bay_name: string | null; x_m: number; y_m: number; sort_order: number }>;
    edges: Array<{ id: string; floor_id: string; from_node_id: string; to_node_id: string; length_m: number; bearing_deg: number; bays_crossed: number }>;
    rooms: Array<{ id: string; node_id: string; room_number: string; side: "left" | "right"; sort_order: number }>;
    landmarks: Array<{ id: string; node_id: string; name: string }>;
    markers: Array<{ id: string; node_id: string; facing_deg: number; retired: number }>;
    exit_statuses: Array<{ node_id: string; available: number; changed_at: number }>;
  };
  return {
    floors: raw.floors.map((f) => ({ id: f.id, label: f.label, sortOrder: f.sort_order })),
    nodes: raw.nodes.map((n) => ({ id: n.id, floorId: n.floor_id, kind: n.kind, bayName: n.bay_name, x: n.x_m, y: n.y_m, sortOrder: n.sort_order })),
    edges: raw.edges.map((e) => ({ id: e.id, floorId: e.floor_id, fromNodeId: e.from_node_id, toNodeId: e.to_node_id, lengthM: e.length_m, bearingDeg: e.bearing_deg, baysCrossed: e.bays_crossed })),
    rooms: raw.rooms.map((r) => ({ id: r.id, nodeId: r.node_id, roomNumber: r.room_number, side: r.side, sortOrder: r.sort_order })),
    landmarks: raw.landmarks.map((l) => ({ id: l.id, nodeId: l.node_id, name: l.name })),
    markers: raw.markers.map((m) => ({ id: m.id, nodeId: m.node_id, facingDeg: m.facing_deg, retired: m.retired === 1 })),
    exitStatuses: raw.exit_statuses.map((s) => ({ nodeId: s.node_id, available: s.available === 1, changedAt: s.changed_at })),
  };
}

describe("sample corridor template (issue #2 acceptance, checked in issue #5)", () => {
  it("has no floor-plan defects, including marker orientation", () => {
    expect(validateFloorPlan(loadSample())).toEqual([]);
  });

  it("has one live marker per bay", () => {
    const sample = loadSample();
    expect(sample.markers).toHaveLength(10);
    expect(sample.markers.every((m) => !m.retired)).toBe(true);
  });
});
