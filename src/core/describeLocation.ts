import type { ResolvedMarker } from "./resolveMarker";
import type { FloorPlan } from "./types";

// 6.3 describeLocation. Pure.
// Left and right here are as seen by a walker moving along the floor's canonical
// direction (the sort-order direction). Route guidance uses the same convention
// through guideToRoom, which converts sides to the walker's direction of travel.

export interface RoomRange {
  readonly first: string;
  readonly last: string;
}

export interface Location {
  readonly floorLabel: string;
  readonly bayName: string | null;
  readonly landmarks: readonly string[];
  readonly left: RoomRange | null;
  readonly right: RoomRange | null;
}

export function describeLocation(marker: ResolvedMarker, plan: FloorPlan): Location {
  const floorLabel = plan.floors.find((f) => f.id === marker.floorId)?.label ?? "";
  const landmarks = plan.landmarks
    .filter((l) => l.nodeId === marker.nodeId)
    .map((l) => l.name);
  const rooms = plan.rooms
    .filter((r) => r.nodeId === marker.nodeId)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    floorLabel,
    bayName: marker.bayName,
    landmarks,
    left: rangeOf(rooms.filter((r) => r.side === "left").map((r) => r.roomNumber)),
    right: rangeOf(rooms.filter((r) => r.side === "right").map((r) => r.roomNumber)),
  };
}

function rangeOf(numbers: readonly string[]): RoomRange | null {
  const first = numbers[0];
  const last = numbers[numbers.length - 1];
  if (first === undefined || last === undefined) return null;
  return { first, last };
}
