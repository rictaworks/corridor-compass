import type { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";
import { normalizeRoomNumber } from "../core/normalizeRoomNumber";
import type { ErrorCode } from "../core/errors";
import type { FloorPlan, NodeKind, Side } from "../core/types";
import { newSecret } from "./session";

// S-01: register and update floor-plan rows. Rows are never deleted here, because deleting a
// node would cascade to its markers. Every row is referenced by ID and must belong to the
// caller's session (requirements.md 11.3). A missing or foreign ID answers NOT_FOUND.

export type WriteOutcome = { ok: true } | { ok: false; status: 404 | 409 | 422 | 500; error: string };

type Json = Record<string, unknown>;

const NODE_KINDS: readonly NodeKind[] = ["bay", "junction", "elevator_hall", "exit"];
const SIDES: readonly Side[] = ["left", "right"];

function fail(status: 404 | 409 | 422, error: string): WriteOutcome {
  return { ok: false, status, error };
}

function asArray(value: unknown): Json[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  return value.every((v) => v !== null && typeof v === "object") ? (value as Json[]) : null;
}

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export async function saveFloor(d1: D1Database, sessionId: string, body: unknown, plan: FloorPlan): Promise<WriteOutcome> {
  if (body === null || typeof body !== "object") return fail(422, "INVALID_VALUE");
  const doc = body as Json;
  const floors = asArray(doc.floors);
  const nodes = asArray(doc.nodes);
  const edges = asArray(doc.edges);
  const rooms = asArray(doc.rooms);
  const landmarks = asArray(doc.landmarks);
  if (!floors || !nodes || !edges || !rooms || !landmarks) return fail(422, "INVALID_VALUE");

  const floorIds = new Set(plan.floors.map((f) => f.id));
  const nodeIds = new Set(plan.nodes.map((n) => n.id));
  const edgeIds = new Set(plan.edges.map((e) => e.id));
  const roomIds = new Set(plan.rooms.map((r) => r.id));
  const landmarkIds = new Set(plan.landmarks.map((l) => l.id));
  const statements: D1PreparedStatement[] = [];
  const owned = (set: Set<string>, id: unknown): boolean => typeof id === "string" && set.has(id);
  const assign = (id: unknown): string => (typeof id === "string" ? id : newSecret(16));

  for (const f of floors) {
    if (typeof f.label !== "string" || f.label.length < 1 || f.label.length > 10 || !isInt(f.sortOrder)) return fail(422, "INVALID_VALUE");
    if (f.id !== undefined && !owned(floorIds, f.id)) return fail(404, "NOT_FOUND");
    const id = assign(f.id);
    statements.push(
      f.id !== undefined
        ? d1.prepare("UPDATE floor SET label = ?, sort_order = ? WHERE id = ? AND owner_session_id = ?").bind(f.label, f.sortOrder, id, sessionId)
        : d1.prepare("INSERT INTO floor (id, owner_session_id, label, sort_order) VALUES (?, ?, ?, ?)").bind(id, sessionId, f.label, f.sortOrder),
    );
  }

  for (const n of nodes) {
    if (!owned(floorIds, n.floorId)) return fail(404, "NOT_FOUND");
    if (typeof n.kind !== "string" || !NODE_KINDS.includes(n.kind as NodeKind)) return fail(422, "INVALID_VALUE");
    const bayName = n.kind === "bay" ? n.bayName : null;
    if (n.kind === "bay" && (typeof bayName !== "string" || bayName.length < 1 || bayName.length > 40)) return fail(422, "INVALID_VALUE");
    if (n.kind !== "bay" && n.bayName !== undefined && n.bayName !== null) return fail(422, "INVALID_VALUE");
    if (!isNum(n.x) || !isNum(n.y) || !isInt(n.sortOrder)) return fail(422, "INVALID_VALUE");
    if (n.id !== undefined && !owned(nodeIds, n.id)) return fail(404, "NOT_FOUND");
    const id = assign(n.id);
    statements.push(
      n.id !== undefined
        ? d1
            .prepare("UPDATE node SET floor_id = ?, kind = ?, bay_name = ?, x_m = ?, y_m = ?, sort_order = ? WHERE id = ? AND owner_session_id = ?")
            .bind(n.floorId, n.kind, bayName, n.x, n.y, n.sortOrder, id, sessionId)
        : d1
            .prepare("INSERT INTO node (id, owner_session_id, floor_id, kind, bay_name, x_m, y_m, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(id, sessionId, n.floorId, n.kind, bayName, n.x, n.y, n.sortOrder),
    );
  }

  for (const e of edges) {
    if (!owned(floorIds, e.floorId) || !owned(nodeIds, e.fromNodeId) || !owned(nodeIds, e.toNodeId)) return fail(404, "NOT_FOUND");
    if (e.fromNodeId === e.toNodeId) return fail(422, "INVALID_VALUE");
    if (!isNum(e.lengthM) || e.lengthM <= 0 || !isNum(e.bearingDeg) || e.bearingDeg < 0 || e.bearingDeg >= 360) return fail(422, "INVALID_VALUE");
    if (!isInt(e.baysCrossed) || e.baysCrossed < 0) return fail(422, "INVALID_VALUE");
    if (e.id !== undefined && !owned(edgeIds, e.id)) return fail(404, "NOT_FOUND");
    const id = assign(e.id);
    statements.push(
      e.id !== undefined
        ? d1
            .prepare("UPDATE edge SET floor_id = ?, from_node_id = ?, to_node_id = ?, length_m = ?, bearing_deg = ?, bays_crossed = ? WHERE id = ? AND owner_session_id = ?")
            .bind(e.floorId, e.fromNodeId, e.toNodeId, e.lengthM, e.bearingDeg, e.baysCrossed, id, sessionId)
        : d1
            .prepare("INSERT INTO edge (id, owner_session_id, floor_id, from_node_id, to_node_id, length_m, bearing_deg, bays_crossed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(id, sessionId, e.floorId, e.fromNodeId, e.toNodeId, e.lengthM, e.bearingDeg, e.baysCrossed),
    );
  }

  for (const r of rooms) {
    if (!owned(nodeIds, r.nodeId)) return fail(404, "NOT_FOUND");
    if (typeof r.roomNumber !== "string") return fail(422, "INVALID_VALUE");
    const number = normalizeRoomNumber(r.roomNumber);
    if (!number.ok) return fail(422, number.error satisfies ErrorCode);
    if (typeof r.side !== "string" || !SIDES.includes(r.side as Side) || !isInt(r.sortOrder)) return fail(422, "INVALID_VALUE");
    if (r.id !== undefined && !owned(roomIds, r.id)) return fail(404, "NOT_FOUND");
    const id = assign(r.id);
    statements.push(
      r.id !== undefined
        ? d1
            .prepare("UPDATE room SET node_id = ?, room_number = ?, side = ?, sort_order = ? WHERE id = ? AND owner_session_id = ?")
            .bind(r.nodeId, number.value, r.side, r.sortOrder, id, sessionId)
        : d1
            .prepare("INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES (?, ?, ?, ?, ?, ?)")
            .bind(id, sessionId, r.nodeId, number.value, r.side, r.sortOrder),
    );
  }

  for (const l of landmarks) {
    if (!owned(nodeIds, l.nodeId)) return fail(404, "NOT_FOUND");
    if (typeof l.name !== "string" || l.name.trim().length < 1 || l.name.length > 60) return fail(422, "INVALID_VALUE");
    if (l.id !== undefined && !owned(landmarkIds, l.id)) return fail(404, "NOT_FOUND");
    const id = assign(l.id);
    statements.push(
      l.id !== undefined
        ? d1.prepare("UPDATE landmark SET node_id = ?, name = ? WHERE id = ? AND owner_session_id = ?").bind(l.nodeId, l.name, id, sessionId)
        : d1.prepare("INSERT INTO landmark (id, owner_session_id, node_id, name) VALUES (?, ?, ?, ?)").bind(id, sessionId, l.nodeId, l.name),
    );
  }

  if (statements.length === 0) return { ok: true };
  try {
    await d1.batch(statements);
    return { ok: true };
  } catch (error) {
    // The schema enforces uniqueness and value rules; map its failures to stable codes.
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE constraint failed: room\b/.test(message)) return fail(409, "DUPLICATE_ROOM_NUMBER");
    if (/CHECK constraint failed/.test(message)) return fail(422, "INVALID_VALUE");
    if (/FOREIGN KEY constraint failed/.test(message)) return fail(404, "NOT_FOUND");
    return { ok: false, status: 500, error: "WRITE_FAILED" };
  }
}
