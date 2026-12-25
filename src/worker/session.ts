import type { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";
import sampleJson from "../web/sample-corridor.json";

// Session model (instructions.md sections 11.2 to 11.4, 14.3). Pure helpers plus thin D1 access.

export interface SessionRecord {
  readonly id: string;
  readonly csrfToken: string;
  readonly createdAt: number;
  readonly lastSeenAt: number;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const JST_OFFSET_MS = 9 * HOUR_MS;
const RESET_HOUR_JST_MS = 3 * HOUR_MS;

export const IDLE_TIMEOUT_MS = 30 * MINUTE_MS;
export const ABSOLUTE_TIMEOUT_MS = 12 * HOUR_MS;

// 32 random bytes from the Web Crypto CSPRNG, base64url without padding (256 bits).
export function newSecret(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// The most recent JST 03:00 at or before `now`, as a UTC epoch in ms.
export function lastDailyReset(now: number): number {
  const jstDayStart = Math.floor((now + JST_OFFSET_MS - RESET_HOUR_JST_MS) / DAY_MS) * DAY_MS;
  return jstDayStart + RESET_HOUR_JST_MS - JST_OFFSET_MS;
}

export function isSessionValid(session: SessionRecord, now: number): boolean {
  if (now - session.lastSeenAt >= IDLE_TIMEOUT_MS) return false;
  if (now - session.createdAt >= ABSOLUTE_TIMEOUT_MS) return false;
  if (session.createdAt < lastDailyReset(now)) return false;
  return true;
}

interface SampleCorridor {
  readonly floors: ReadonlyArray<{ id: string; label: string; sort_order: number }>;
  readonly nodes: ReadonlyArray<{ id: string; floor_id: string; kind: string; bay_name: string | null; x_m: number; y_m: number; sort_order: number }>;
  readonly edges: ReadonlyArray<{ id: string; floor_id: string; from_node_id: string; to_node_id: string; length_m: number; bearing_deg: number; bays_crossed: number }>;
  readonly rooms: ReadonlyArray<{ id: string; node_id: string; room_number: string; side: string; sort_order: number }>;
  readonly landmarks: ReadonlyArray<{ id: string; node_id: string; name: string }>;
  readonly markers: ReadonlyArray<{ id: string; node_id: string; facing_deg: number; retired: number }>;
  readonly exit_statuses: ReadonlyArray<{ node_id: string; available: number; changed_at: number }>;
}

// Every row ID is global (primary key), so the template IDs are replaced with new random IDs.
function copyStatements(d1: D1Database, sessionId: string, now: number): D1PreparedStatement[] {
  const sample = sampleJson as unknown as SampleCorridor;
  const ids = new Map<string, string>();
  const idFor = (templateId: string): string => {
    const existing = ids.get(templateId);
    if (existing) return existing;
    const fresh = newSecret(16);
    ids.set(templateId, fresh);
    return fresh;
  };
  const statements: D1PreparedStatement[] = [];

  for (const f of sample.floors) {
    statements.push(
      d1.prepare("INSERT INTO floor (id, owner_session_id, label, sort_order) VALUES (?, ?, ?, ?)").bind(idFor(f.id), sessionId, f.label, f.sort_order),
    );
  }
  for (const n of sample.nodes) {
    statements.push(
      d1
        .prepare("INSERT INTO node (id, owner_session_id, floor_id, kind, bay_name, x_m, y_m, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(idFor(n.id), sessionId, idFor(n.floor_id), n.kind, n.bay_name, n.x_m, n.y_m, n.sort_order),
    );
  }
  for (const e of sample.edges) {
    statements.push(
      d1
        .prepare("INSERT INTO edge (id, owner_session_id, floor_id, from_node_id, to_node_id, length_m, bearing_deg, bays_crossed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(idFor(e.id), sessionId, idFor(e.floor_id), idFor(e.from_node_id), idFor(e.to_node_id), e.length_m, e.bearing_deg, e.bays_crossed),
    );
  }
  for (const r of sample.rooms) {
    statements.push(
      d1
        .prepare("INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(idFor(r.id), sessionId, idFor(r.node_id), r.room_number, r.side, r.sort_order),
    );
  }
  for (const l of sample.landmarks) {
    statements.push(
      d1.prepare("INSERT INTO landmark (id, owner_session_id, node_id, name) VALUES (?, ?, ?, ?)").bind(idFor(l.id), sessionId, idFor(l.node_id), l.name),
    );
  }
  for (const m of sample.markers) {
    // Marker IDs are fresh random values per session: they go into QR codes and are never reused.
    statements.push(
      d1
        .prepare("INSERT INTO marker (id, owner_session_id, node_id, facing_deg, retired, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(newSecret(16), sessionId, idFor(m.node_id), m.facing_deg, m.retired, now),
    );
  }
  for (const s of sample.exit_statuses) {
    statements.push(
      d1
        .prepare("INSERT INTO exit_status (node_id, owner_session_id, available, changed_at) VALUES (?, ?, ?, ?)")
        .bind(idFor(s.node_id), sessionId, s.available, s.changed_at),
    );
  }
  return statements;
}

export async function createSession(d1: D1Database, now: number): Promise<SessionRecord> {
  const session: SessionRecord = { id: newSecret(32), csrfToken: newSecret(32), createdAt: now, lastSeenAt: now };
  await d1.batch([
    d1
      .prepare("INSERT INTO session (id, csrf_token, created_at, last_seen_at) VALUES (?, ?, ?, ?)")
      .bind(session.id, session.csrfToken, session.createdAt, session.lastSeenAt),
    ...copyStatements(d1, session.id, now),
  ]);
  return session;
}

export async function loadSession(d1: D1Database, id: string): Promise<SessionRecord | null> {
  const row = await d1
    .prepare("SELECT id, csrf_token, created_at, last_seen_at FROM session WHERE id = ?")
    .bind(id)
    .first<{ id: string; csrf_token: string; created_at: number; last_seen_at: number }>();
  if (!row) return null;
  return { id: row.id, csrfToken: row.csrf_token, createdAt: row.created_at, lastSeenAt: row.last_seen_at };
}

export async function touchSession(d1: D1Database, id: string, now: number): Promise<void> {
  await d1.prepare("UPDATE session SET last_seen_at = ? WHERE id = ?").bind(now, id).run();
}

// Deleting the session row cascades to every row it owns (schema: ON DELETE CASCADE).
export async function endSession(d1: D1Database, id: string): Promise<void> {
  await d1.prepare("DELETE FROM session WHERE id = ?").bind(id).run();
}

// Daily reset: child tables first, then the session rows.
export const RESET_TABLES_IN_ORDER = ["exit_status", "inspection", "marker", "landmark", "room", "edge", "node", "floor", "session"] as const;

export async function resetAllData(d1: D1Database): Promise<void> {
  await d1.batch(RESET_TABLES_IN_ORDER.map((table) => d1.prepare(`DELETE FROM ${table}`)));
}
