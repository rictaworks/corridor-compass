import type { FloorPlan, Node } from "./types";

// Bearings: degrees clockwise from north, in [0, 360). Pure helpers.

export const SAME_DIRECTION_TOLERANCE_DEG = 1;

export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function oppositeDeg(deg: number): number {
  return normalizeDeg(deg + 180);
}

export function sameDirection(a: number, b: number): boolean {
  const diff = Math.abs(normalizeDeg(a - b));
  return diff <= SAME_DIRECTION_TOLERANCE_DEG || diff >= 360 - SAME_DIRECTION_TOLERANCE_DEG;
}

// Bearing from one point to another: x is east, y is north.
export function bearingBetween(from: Pick<Node, "x" | "y">, to: Pick<Node, "x" | "y">): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return 0;
  return normalizeDeg((Math.atan2(dx, dy) * 180) / Math.PI);
}

// Canonical corridor direction of a floor (requirements.md section 12): from the
// node with the lowest sort order to the node with the highest.
export function canonicalBearing(plan: FloorPlan, floorId: string): number {
  const nodes = plan.nodes
    .filter((n) => n.floorId === floorId)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (!first || !last || first === last) return 0;
  return bearingBetween(first, last);
}
