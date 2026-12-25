import type { InstructionPart, Path } from "./instructions";
import type { ErrorCode } from "./errors";
import { normalizeDeg, oppositeDeg, sameDirection } from "./geometry";
import { firstStepTurn, relativeTurn } from "./relativeTurn";
import type { FloorPlan, Result } from "./types";

// 6.7 buildInstructions. Pure.
// Walking direction of an edge is its stored bearing when walked from->to, and the
// opposite bearing otherwise.

interface Step {
  readonly dir: number;
  readonly lengthM: number;
  readonly enteredKind: string | undefined;
  readonly enteredNodeId: string;
}

// Straight-run metres are rounded to the nearest 5 m. A run is never shown as 0 m.
export function roundRunMetres(metres: number): number {
  return Math.max(5, Math.round(metres / 5) * 5);
}

export function buildInstructions(path: Path, plan: FloorPlan, facingDeg: number): Result<InstructionPart[]> {
  if (path.edgeIds.length === 0) return { ok: true, value: [] };

  const edges = new Map(plan.edges.map((e) => [e.id, e]));
  const kinds = new Map(plan.nodes.map((n) => [n.id, n.kind]));
  const steps: Step[] = [];
  for (let i = 0; i < path.edgeIds.length; i += 1) {
    const edgeId = path.edgeIds[i];
    const from = path.nodeIds[i];
    const to = path.nodeIds[i + 1];
    const edge = edgeId === undefined ? undefined : edges.get(edgeId);
    if (!edge || from === undefined || to === undefined) return fail("NO_ROUTE");
    const dir = edge.fromNodeId === from ? normalizeDeg(edge.bearingDeg) : oppositeDeg(edge.bearingDeg);
    steps.push({ dir, lengthM: edge.lengthM, enteredKind: kinds.get(to), enteredNodeId: to });
  }

  const first = steps[0];
  if (!first) return fail("NO_ROUTE");
  const firstTurn = firstStepTurn(facingDeg, first.dir);
  if (!firstTurn.ok) return fail(firstTurn.error);

  const parts: InstructionPart[] = [{ kind: "FIRST_STEP", value: firstTurn.value }];

  // A straight run collects steps with the same direction (within tolerance).
  let runMetres = 0;
  let runBays = 0;
  let runLandmarks: string[] = [];
  const flush = () => {
    parts.push({ kind: "STRAIGHT", value: { bays: runBays, meters: roundRunMetres(runMetres) } });
    for (const name of runLandmarks) parts.push({ kind: "LANDMARK", value: name });
    runMetres = 0;
    runBays = 0;
    runLandmarks = [];
  };

  let previousDir = first.dir;
  for (const [index, step] of steps.entries()) {
    if (index > 0 && !sameDirection(previousDir, step.dir)) {
      const turn = relativeTurn(previousDir, step.dir);
      if (turn === "back") return fail("PATH_REVERSAL");
      if (turn !== "front") {
        flush();
        parts.push({ kind: "TURN", value: turn });
        previousDir = step.dir;
      }
      // A "front" bend under the tolerance keeps the current run going.
    }
    runMetres += step.lengthM;
    if (step.enteredKind === "bay") runBays += 1;
    for (const landmark of plan.landmarks) {
      if (landmark.nodeId === step.enteredNodeId) runLandmarks.push(landmark.name);
    }
  }
  flush();
  return { ok: true, value: parts };
}

function fail(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}
