import type { ErrorCode } from "./errors";
import type { Guidance, InstructionPart } from "./instructions";
import { buildInstructions } from "./buildInstructions";
import { canonicalBearing, normalizeDeg } from "./geometry";
import { findRoom } from "./findRoom";
import { normalizeRoomNumber } from "./normalizeRoomNumber";
import { resolveMarker } from "./resolveMarker";
import { relativeTurn } from "./relativeTurn";
import { shortestPath } from "./shortestPath";
import type { FloorPlan, Result, Side } from "./types";

// 6.8 guideToRoom. Pure. Steps: normalizeRoomNumber, resolveMarker, findRoom, then route.

const NO_EXCLUSIONS: ReadonlySet<string> = new Set();

export function guideToRoom(markerId: string, input: string, plan: FloorPlan): Result<Guidance> {
  const normalized = normalizeRoomNumber(input);
  if (!normalized.ok) return fail(normalized.error);

  const marker = resolveMarker(markerId, plan);
  if (!marker.ok) return fail(marker.error);

  const room = findRoom(normalized.value, plan);
  if (!room.ok) return fail(room.error);

  const roomNode = plan.nodes.find((n) => n.id === room.value.nodeId);
  const roomRecord = plan.rooms.find((r) => r.id === room.value.roomId);
  if (!roomNode || !roomRecord) return fail("ROOM_NOT_FOUND");

  // Same bay as the marker: only the room's side, as the walker sees it along the corridor.
  if (roomNode.id === marker.value.nodeId) {
    const part: InstructionPart = {
      kind: "SAME_BAY",
      value: { side: roomRecord.side, bayName: roomNode.bayName ?? "" },
    };
    return { ok: true, value: { parts: [part], totalM: 0 } };
  }

  // Same floor: route to the room's node, then state the room's side.
  if (room.value.floorId === marker.value.floorId) {
    const route = shortestPath(marker.value.nodeId, [roomNode.id], plan, NO_EXCLUSIONS);
    if (!route.ok) return fail(route.error);

    const instructions = buildInstructions(route.value, plan, marker.value.facingDeg);
    if (!instructions.ok) return fail(instructions.error);

    const lastEdgeDir = lastWalkingDirection(route.value, plan);
    if (lastEdgeDir === null) return fail("NO_ROUTE");
    const side = walkerSide(roomRecord.side, lastEdgeDir, canonicalBearing(plan, marker.value.floorId));
    if (!side.ok) return fail(side.error);

    const parts: InstructionPart[] = [
      ...instructions.value,
      { kind: "ROOM", value: { side: side.value, bayName: roomNode.bayName ?? "" } },
    ];
    return { ok: true, value: { parts, totalM: route.value.totalM } };
  }

  // Another floor: route to an elevator hall on the marker's floor, then state the floor.
  const halls = plan.nodes
    .filter((n) => n.kind === "elevator_hall" && n.floorId === marker.value.floorId)
    .map((n) => n.id);
  if (halls.length === 0) return fail("NO_ELEVATOR_HALL");

  const route = shortestPath(marker.value.nodeId, halls, plan, NO_EXCLUSIONS);
  if (!route.ok) return fail(route.error);

  const instructions = buildInstructions(route.value, plan, marker.value.facingDeg);
  if (!instructions.ok) return fail(instructions.error);

  const floorLabel = plan.floors.find((f) => f.id === room.value.floorId)?.label ?? "";
  const parts: InstructionPart[] = [...instructions.value, { kind: "FLOOR_CHANGE", value: floorLabel }];
  return { ok: true, value: { parts, totalM: route.value.totalM } };
}

// Direction in which the walker traverses the last edge of the route.
function lastWalkingDirection(route: { readonly nodeIds: readonly string[]; readonly edgeIds: readonly string[] }, plan: FloorPlan): number | null {
  const edgeId = route.edgeIds.at(-1);
  const from = route.nodeIds.at(-2);
  const edge = plan.edges.find((e) => e.id === edgeId);
  if (!edge || from === undefined) return null;
  return edge.fromNodeId === from ? normalizeDeg(edge.bearingDeg) : normalizeDeg(edge.bearingDeg + 180);
}

// A room's side is stored relative to the floor's canonical direction. Converted to the
// walker's direction of travel (which is parallel to the corridor), it flips when the
// walker moves against the canonical direction.
function walkerSide(stored: Side, walkingDeg: number, canonicalDeg: number): Result<Side> {
  const sideBearing = normalizeDeg(canonicalDeg + (stored === "left" ? -90 : 90));
  const turn = relativeTurn(walkingDeg, sideBearing);
  if (turn === "left" || turn === "right") return { ok: true, value: turn };
  // The side is not perpendicular to the walker's direction: inconsistent plan data.
  // validateFloorPlan (issue #5) reports this; no route is offered on it.
  return fail("NO_ROUTE");
}

function fail(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}
