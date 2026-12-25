import type { Result, FloorPlan } from "./types";

// 6.2 resolveMarker. Pure.

export interface ResolvedMarker {
  readonly markerId: string;
  readonly nodeId: string;
  readonly floorId: string;
  readonly bayName: string | null;
  readonly facingDeg: number;
}

export function resolveMarker(markerId: string, plan: FloorPlan): Result<ResolvedMarker> {
  // 1. Not registered.
  const marker = plan.markers.find((m) => m.id === markerId);
  if (!marker) return { ok: false, error: "MARKER_NOT_FOUND" };

  // 2. Retired.
  if (marker.retired) return { ok: false, error: "MARKER_RETIRED" };

  // 3. Its node is missing from the plan.
  const node = plan.nodes.find((n) => n.id === marker.nodeId);
  if (!node) return { ok: false, error: "MARKER_ORPHANED" };

  // 4. Return the marker's node, facing, bay name, and floor.
  return {
    ok: true,
    value: {
      markerId: marker.id,
      nodeId: node.id,
      floorId: node.floorId,
      bayName: node.bayName,
      facingDeg: marker.facingDeg,
    },
  };
}
