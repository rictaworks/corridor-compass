import type { FloorPlan, Result, Side } from "./types";

// 6.4 findRoom. Pure. Exact match only; no prefix or near matching.
// Deviation noted in the PR: the data model has no door position, so rooms are at their node.

export interface FoundRoom {
  readonly roomId: string;
  readonly nodeId: string;
  readonly floorId: string;
  readonly side: Side;
}

export function findRoom(roomNumber: string, plan: FloorPlan): Result<FoundRoom> {
  const matches = plan.rooms.filter((room) => room.roomNumber === roomNumber);

  if (matches.length === 0) return { ok: false, error: "ROOM_NOT_FOUND" };
  if (matches.length > 1) return { ok: false, error: "ROOM_AMBIGUOUS" };

  const room = matches[0];
  if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };

  const node = plan.nodes.find((n) => n.id === room.nodeId);
  if (!node) return { ok: false, error: "ROOM_NOT_FOUND" };

  return {
    ok: true,
    value: { roomId: room.id, nodeId: node.id, floorId: node.floorId, side: room.side },
  };
}
