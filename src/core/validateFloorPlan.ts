import { bearingBetween, normalizeDeg, oppositeDeg } from "./geometry";
import { firstStepTurn } from "./relativeTurn";
import { shortestPath } from "./shortestPath";
import type { FloorPlan } from "./types";

// 6.11 validateFloorPlan. Pure. Returns every defect; an empty list means the plan is usable.

export type DefectCode =
  | "ISOLATED_NODE"
  | "UNREACHABLE_BAY"
  | "ROOM_NOT_ON_BAY"
  | "DUPLICATE_ROOM_NUMBER"
  | "MARKER_ORIENTATION_INVALID"
  | "EDGE_BEARING_MISMATCH";

export interface Defect {
  readonly code: DefectCode;
  readonly subjectId: string;
  readonly floorId: string | null;
}

const BEARING_TOLERANCE_DEG = 45;

export function validateFloorPlan(plan: FloorPlan): Defect[] {
  const defects: Defect[] = [];
  const nodeById = new Map(plan.nodes.map((n) => [n.id, n]));

  // 1. Nodes not joined to any edge.
  const joined = new Set<string>();
  for (const edge of plan.edges) {
    joined.add(edge.fromNodeId);
    joined.add(edge.toNodeId);
  }
  for (const node of plan.nodes) {
    if (!joined.has(node.id)) defects.push({ code: "ISOLATED_NODE", subjectId: node.id, floorId: node.floorId });
  }

  // 2. Bays that cannot reach any exit. Exit availability is ignored here: a closed exit is
  //    an operational state (instructions.md 6.9), not a defect in the plan.
  const exits = plan.nodes.filter((n) => n.kind === "exit");
  const allExitsOpen = { ...plan, exitStatuses: exits.map((e) => ({ nodeId: e.id, available: true, changedAt: 0 })) };
  for (const bay of plan.nodes.filter((n) => n.kind === "bay")) {
    const route = shortestPath(bay.id, exits.map((e) => e.id), allExitsOpen, new Set());
    if (!route.ok) defects.push({ code: "UNREACHABLE_BAY", subjectId: bay.id, floorId: bay.floorId });
  }

  // 3. Rooms that do not face a bay.
  for (const room of plan.rooms) {
    const node = nodeById.get(room.nodeId);
    if (!node || node.kind !== "bay") {
      defects.push({ code: "ROOM_NOT_ON_BAY", subjectId: room.id, floorId: node?.floorId ?? null });
    }
  }

  // 4. Room numbers used more than once (reported once per number).
  const firstFloorByNumber = new Map<string, string | null>();
  const counts = new Map<string, number>();
  for (const room of plan.rooms) {
    counts.set(room.roomNumber, (counts.get(room.roomNumber) ?? 0) + 1);
    if (!firstFloorByNumber.has(room.roomNumber)) {
      firstFloorByNumber.set(room.roomNumber, nodeById.get(room.nodeId)?.floorId ?? null);
    }
  }
  for (const [number, count] of counts) {
    if (count > 1) defects.push({ code: "DUPLICATE_ROOM_NUMBER", subjectId: number, floorId: firstFloorByNumber.get(number) ?? null });
  }

  // 5. Live markers whose facing runs along the corridor at their node (6.6 step 4).
  for (const marker of plan.markers) {
    if (marker.retired) continue;
    const node = nodeById.get(marker.nodeId);
    if (!node) continue;
    if (outwardDirections(node.id, plan).length === 0) continue; // An isolated node is already reported above.
    if (!markerOrientationOk(marker.facingDeg, node.id, plan)) {
      defects.push({ code: "MARKER_ORIENTATION_INVALID", subjectId: marker.id, floorId: node.floorId });
    }
  }

  // 6. Edges whose stored bearing is off from their coordinates by 45 degrees or more.
  for (const edge of plan.edges) {
    const from = nodeById.get(edge.fromNodeId);
    const to = nodeById.get(edge.toNodeId);
    if (!from || !to) continue;
    if (from.x === to.x && from.y === to.y) continue;
    const actual = bearingBetween(from, to);
    const diff = Math.abs(normalizeDeg(edge.bearingDeg - actual));
    const angle = Math.min(diff, 360 - diff);
    if (angle >= BEARING_TOLERANCE_DEG) defects.push({ code: "EDGE_BEARING_MISMATCH", subjectId: edge.id, floorId: edge.floorId });
  }

  return defects;
}

// Directions a walker can take away from a node along its edges.
export function outwardDirections(nodeId: string, plan: FloorPlan): number[] {
  return plan.edges
    .filter((e) => e.fromNodeId === nodeId || e.toNodeId === nodeId)
    .map((e) => (e.fromNodeId === nodeId ? normalizeDeg(e.bearingDeg) : oppositeDeg(e.bearingDeg)));
}

// A marker's facing is valid when at least one corridor leaves its node at a right angle to it (6.6 step 4).
// A node with no edges cannot be checked and is not valid.
export function markerOrientationOk(facingDeg: number, nodeId: string, plan: FloorPlan): boolean {
  const outward = outwardDirections(nodeId, plan);
  return outward.some((dir) => firstStepTurn(facingDeg, dir).ok);
}

// instructions.md 6.11 step 7 and 8.3: a floor with any defect stops guest guidance.
export function floorHasDefects(plan: FloorPlan, floorId: string): boolean {
  return validateFloorPlan(plan).some((d) => d.floorId === floorId);
}
