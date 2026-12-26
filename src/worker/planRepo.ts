import type { D1Database } from "@cloudflare/workers-types";
import type { FloorPlan } from "../core/types";

// Loads one session's floor plan from D1 (all reads are scoped to owner_session_id).
// Foreign marker IDs are therefore absent from the plan, and resolve as "not found".

interface Rows {
  floors: Array<{ id: string; label: string; sort_order: number }>;
  nodes: Array<{ id: string; floor_id: string; kind: FloorPlan["nodes"][number]["kind"]; bay_name: string | null; x_m: number; y_m: number; sort_order: number }>;
  edges: Array<{ id: string; floor_id: string; from_node_id: string; to_node_id: string; length_m: number; bearing_deg: number; bays_crossed: number }>;
  rooms: Array<{ id: string; node_id: string; room_number: string; side: "left" | "right"; sort_order: number }>;
  landmarks: Array<{ id: string; node_id: string; name: string }>;
  markers: Array<{ id: string; node_id: string; facing_deg: number; retired: number }>;
  exit_statuses: Array<{ node_id: string; available: number; changed_at: number }>;
}

export async function loadFloorPlan(d1: D1Database, sessionId: string): Promise<FloorPlan> {
  const q = async <T>(sql: string): Promise<T[]> => (await d1.prepare(sql).bind(sessionId).all<T>()).results;
  const rows: Rows = {
    floors: await q("SELECT id, label, sort_order FROM floor WHERE owner_session_id = ? ORDER BY sort_order, id"),
    nodes: await q("SELECT id, floor_id, kind, bay_name, x_m, y_m, sort_order FROM node WHERE owner_session_id = ? ORDER BY sort_order, id"),
    edges: await q("SELECT id, floor_id, from_node_id, to_node_id, length_m, bearing_deg, bays_crossed FROM edge WHERE owner_session_id = ? ORDER BY id"),
    rooms: await q("SELECT id, node_id, room_number, side, sort_order FROM room WHERE owner_session_id = ? ORDER BY sort_order, id"),
    landmarks: await q("SELECT id, node_id, name FROM landmark WHERE owner_session_id = ? ORDER BY id"),
    markers: await q("SELECT id, node_id, facing_deg, retired FROM marker WHERE owner_session_id = ? ORDER BY id"),
    exit_statuses: await q("SELECT node_id, available, changed_at FROM exit_status WHERE owner_session_id = ?"),
  };
  return {
    floors: rows.floors.map((f) => ({ id: f.id, label: f.label, sortOrder: f.sort_order })),
    nodes: rows.nodes.map((n) => ({ id: n.id, floorId: n.floor_id, kind: n.kind, bayName: n.bay_name, x: n.x_m, y: n.y_m, sortOrder: n.sort_order })),
    edges: rows.edges.map((e) => ({ id: e.id, floorId: e.floor_id, fromNodeId: e.from_node_id, toNodeId: e.to_node_id, lengthM: e.length_m, bearingDeg: e.bearing_deg, baysCrossed: e.bays_crossed })),
    rooms: rows.rooms.map((r) => ({ id: r.id, nodeId: r.node_id, roomNumber: r.room_number, side: r.side, sortOrder: r.sort_order })),
    landmarks: rows.landmarks.map((l) => ({ id: l.id, nodeId: l.node_id, name: l.name })),
    markers: rows.markers.map((m) => ({ id: m.id, nodeId: m.node_id, facingDeg: m.facing_deg, retired: m.retired === 1 })),
    exitStatuses: rows.exit_statuses.map((s) => ({ nodeId: s.node_id, available: s.available === 1, changedAt: s.changed_at })),
  };
}

// The live (not retired) marker ID of each node, if any. Used by the Home and staff plan tables.
export function markerByNode(plan: FloorPlan): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of plan.markers) if (!m.retired && !map.has(m.nodeId)) map.set(m.nodeId, m.id);
  return map;
}
