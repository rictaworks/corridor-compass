import { describe, expect, it } from "vitest";
import { shortestPath } from "../../src/core/shortestPath";
import type { Edge, ExitStatus, FloorPlan, Node } from "../../src/core/types";
import { samplePlan } from "./fixtures";

function plan(nodes: Node[], edges: Edge[], exitStatuses: ExitStatus[] = []): FloorPlan {
  return { floors: [{ id: "f", label: "2F", sortOrder: 2 }], nodes, edges, rooms: [], landmarks: [], markers: [], exitStatuses };
}

function node(id: string, kind: Node["kind"] = "junction"): Node {
  return { id, floorId: "f", kind, bayName: null, x: 0, y: 0, sortOrder: 0 };
}

function edge(id: string, from: string, to: string, lengthM: number): Edge {
  return { id, floorId: "f", fromNodeId: from, toNodeId: to, lengthM, bearingDeg: 0, baysCrossed: 0 };
}

describe("shortestPath (6.5)", () => {
  it("finds the path and its total length", () => {
    const result = shortestPath("n-eh", ["n-b02"], samplePlan(), new Set());
    expect(result).toEqual({
      ok: true,
      value: { nodeIds: ["n-eh", "n-b01", "n-b02"], edgeIds: ["e1", "e2"], totalM: 10 },
    });
  });

  it("returns the nearest of several goals", () => {
    const result = shortestPath("n-eh", ["n-b02", "n-exit-n"], samplePlan(), new Set());
    expect(result.ok && result.value.nodeIds.at(-1)).toBe("n-b02");
  });

  it("returns NO_ROUTE when an excluded edge cuts the only way", () => {
    expect(shortestPath("n-eh", ["n-b02"], samplePlan(), new Set(["e2"]))).toEqual({ ok: false, error: "NO_ROUTE" });
  });

  it("never passes through an unavailable exit", () => {
    const p = samplePlan({ exitStatuses: [{ nodeId: "n-exit-n", available: false, changedAt: 5 }] });
    expect(shortestPath("n-b02", ["n-exit-n"], p, new Set())).toEqual({ ok: false, error: "NO_ROUTE" });
  });

  it("returns NO_ROUTE when the goal is unreachable", () => {
    const p = plan([node("a"), node("b")], []);
    expect(shortestPath("a", ["b"], p, new Set())).toEqual({ ok: false, error: "NO_ROUTE" });
  });

  it("breaks equal-length ties by fewer nodes", () => {
    // Via A: S-A-G is 10 m with 3 nodes. Via B: S-B1-B2-G is 10 m with 4 nodes.
    const p = plan(
      [node("S"), node("A"), node("B1"), node("B2"), node("G")],
      [edge("e-sa", "S", "A", 5), edge("e-ag", "A", "G", 5), edge("e-sb1", "S", "B1", 2.5), edge("e-b1b2", "B1", "B2", 2.5), edge("e-b2g", "B2", "G", 5)],
    );
    const result = shortestPath("S", ["G"], p, new Set());
    expect(result.ok && result.value.nodeIds).toEqual(["S", "A", "G"]);
  });

  it("breaks remaining ties by the smaller goal ID", () => {
    // Both goals are 10 m away with 3 nodes; G1 < G2 decides.
    const p = plan(
      [node("S"), node("n-x"), node("n-y"), node("G1"), node("G2")],
      [edge("e1", "S", "n-x", 5), edge("e2", "n-x", "G1", 5), edge("e3", "S", "n-y", 5), edge("e4", "n-y", "G2", 5)],
    );
    const result = shortestPath("S", ["G2", "G1"], p, new Set());
    expect(result.ok && result.value.nodeIds.at(-1)).toBe("G1");
  });

  it("returns a zero-length path when the start is a goal", () => {
    expect(shortestPath("n-b01", ["n-b01"], samplePlan(), new Set())).toEqual({
      ok: true,
      value: { nodeIds: ["n-b01"], edgeIds: [], totalM: 0 },
    });
  });
});
