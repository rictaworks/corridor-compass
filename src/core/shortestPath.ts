import type { Path } from "./instructions";
import type { ErrorCode } from "./errors";
import type { FloorPlan, Result } from "./types";

// 6.5 shortestPath. Pure. Dijkstra with deterministic tie-breaks:
// shorter distance, then fewer nodes, then smaller goal ID.

const EPS = 1e-9;

interface Label {
  dist: number;
  hops: number;
  prev: string | null;
  edgeId: string | null;
}

function better(a: Label, b: Label): boolean {
  if (Math.abs(a.dist - b.dist) > EPS) return a.dist < b.dist;
  if (a.hops !== b.hops) return a.hops < b.hops;
  return (a.prev ?? "") < (b.prev ?? "");
}

export function shortestPath(
  startNodeId: string,
  goalNodeIds: readonly string[],
  plan: FloorPlan,
  excludedEdgeIds: ReadonlySet<string>,
): Result<Path> {
  const usableExit = new Map(plan.exitStatuses.map((s) => [s.nodeId, s.available]));
  const kindOf = new Map(plan.nodes.map((n) => [n.id, n.kind]));

  // Undirected adjacency, skipping excluded edges and edges that touch an unusable exit.
  const adjacency = new Map<string, Array<{ to: string; edgeId: string; length: number }>>();
  const add = (from: string, to: string, edgeId: string, length: number) => {
    const list = adjacency.get(from) ?? [];
    list.push({ to, edgeId, length });
    adjacency.set(from, list);
  };
  for (const edge of plan.edges) {
    if (excludedEdgeIds.has(edge.id)) continue;
    if (!kindOf.has(edge.fromNodeId) || !kindOf.has(edge.toNodeId)) continue;
    const blocked = [edge.fromNodeId, edge.toNodeId].some((id) => kindOf.get(id) === "exit" && usableExit.get(id) !== true);
    if (blocked) continue;
    add(edge.fromNodeId, edge.toNodeId, edge.id, edge.lengthM);
    add(edge.toNodeId, edge.fromNodeId, edge.id, edge.lengthM);
  }

  if (!kindOf.has(startNodeId)) return fail("NO_ROUTE");

  // Dijkstra over the reachable nodes.
  const labels = new Map<string, Label>([[startNodeId, { dist: 0, hops: 0, prev: null, edgeId: null }]]);
  const done = new Set<string>();
  for (;;) {
    let current: string | null = null;
    let currentLabel: Label | null = null;
    for (const [id, label] of labels) {
      if (done.has(id)) continue;
      if (currentLabel === null || better(label, currentLabel) || (!better(currentLabel, label) && id < (current ?? ""))) {
        current = id;
        currentLabel = label;
      }
    }
    if (current === null || currentLabel === null) break;
    done.add(current);
    for (const step of adjacency.get(current) ?? []) {
      if (done.has(step.to)) continue;
      const candidate: Label = {
        dist: currentLabel.dist + step.length,
        hops: currentLabel.hops + 1,
        prev: current,
        edgeId: step.edgeId,
      };
      const existing = labels.get(step.to);
      if (!existing || better(candidate, existing)) labels.set(step.to, candidate);
    }
  }

  // Choose the goal: shortest distance, then fewer nodes, then smaller ID.
  let bestGoal: string | null = null;
  for (const goal of goalNodeIds) {
    const label = labels.get(goal);
    if (!label) continue;
    if (bestGoal === null) {
      bestGoal = goal;
      continue;
    }
    const best = labels.get(bestGoal);
    if (!best) continue;
    if (better(label, best) || (!better(best, label) && goal < bestGoal)) bestGoal = goal;
  }
  if (bestGoal === null) return fail("NO_ROUTE");

  // Rebuild the path from the labels.
  const nodeIds: string[] = [];
  const edgeIds: string[] = [];
  let cursor: string | null = bestGoal;
  while (cursor !== null) {
    nodeIds.unshift(cursor);
    const label = labels.get(cursor);
    if (!label) break;
    if (label.edgeId !== null) edgeIds.unshift(label.edgeId);
    cursor = label.prev;
  }
  const totalM = labels.get(bestGoal)?.dist ?? 0;
  return { ok: true, value: { nodeIds, edgeIds, totalM } };
}

function fail(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}
