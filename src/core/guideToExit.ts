import type { ErrorCode } from "./errors";
import { buildInstructions } from "./buildInstructions";
import type { Guidance, InstructionPart } from "./instructions";
import { resolveMarker } from "./resolveMarker";
import { shortestPath } from "./shortestPath";
import type { FloorPlan, Result } from "./types";

// 6.9 guideToExit. Pure. Only exits on the marker's floor that are currently available.

const NO_EXCLUSIONS: ReadonlySet<string> = new Set();

export function guideToExit(markerId: string, plan: FloorPlan): Result<Guidance> {
  const marker = resolveMarker(markerId, plan);
  if (!marker.ok) return fail(marker.error);

  const usable = plan.exitStatuses.filter((s) => s.available);
  const goals = usable
    .filter((s) => plan.nodes.some((n) => n.id === s.nodeId && n.kind === "exit" && n.floorId === marker.value.floorId))
    .map((s) => s.nodeId);
  if (goals.length === 0) return fail("EXIT_UNAVAILABLE");

  const route = shortestPath(marker.value.nodeId, goals, plan, NO_EXCLUSIONS);
  if (!route.ok) return fail("EXIT_UNAVAILABLE");

  const exitNodeId = route.value.nodeIds.at(-1);
  const status = plan.exitStatuses.find((s) => s.nodeId === exitNodeId);
  if (!exitNodeId || !status) return fail("EXIT_UNAVAILABLE");

  const instructions = buildInstructions(route.value, plan, marker.value.facingDeg);
  if (!instructions.ok) return fail(instructions.error);

  const parts: InstructionPart[] = [
    ...instructions.value,
    { kind: "EXIT", value: exitNodeId },
    { kind: "LAST_CHANGED", value: status.changedAt },
  ];
  return { ok: true, value: { parts, totalM: route.value.totalM } };
}

function fail(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}
