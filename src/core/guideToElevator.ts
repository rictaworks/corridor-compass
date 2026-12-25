import type { ErrorCode } from "./errors";
import { buildInstructions } from "./buildInstructions";
import type { Guidance, InstructionPart } from "./instructions";
import { resolveMarker } from "./resolveMarker";
import { shortestPath } from "./shortestPath";
import type { FloorPlan, Result } from "./types";

// G-04: guidance from the marker to an elevator hall on the marker's floor. Pure.

const NO_EXCLUSIONS: ReadonlySet<string> = new Set();

export function guideToElevator(markerId: string, plan: FloorPlan): Result<Guidance> {
  const marker = resolveMarker(markerId, plan);
  if (!marker.ok) return fail(marker.error);

  const halls = plan.nodes
    .filter((n) => n.kind === "elevator_hall" && n.floorId === marker.value.floorId)
    .map((n) => n.id);
  if (halls.length === 0) return fail("NO_ELEVATOR_HALL");

  const route = shortestPath(marker.value.nodeId, halls, plan, NO_EXCLUSIONS);
  if (!route.ok) return fail(route.error);

  const instructions = buildInstructions(route.value, plan, marker.value.facingDeg);
  if (!instructions.ok) return fail(instructions.error);

  const parts: InstructionPart[] = [...instructions.value, { kind: "ELEVATOR_HALL" }];
  return { ok: true, value: { parts, totalM: route.value.totalM } };
}

function fail(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}
