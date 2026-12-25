import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { D1Database } from "@cloudflare/workers-types";
import type { DatabaseSync } from "node:sqlite";
import {
  createSession,
  endSession,
  isSessionValid,
  lastDailyReset,
  loadSession,
  resetAllData,
  newSecret,
  type SessionRecord,
} from "../../src/worker/session";
import { createTestDatabase, type TestDatabase } from "./d1fake";

const HOUR = 3_600_000;
const MINUTE = 60_000;

let test: TestDatabase;
let db: DatabaseSync;
let d1: D1Database;

beforeEach(() => {
  test = createTestDatabase();
  db = test.sqlite;
  d1 = test.d1;
});

afterEach(() => {
  db.close();
});

function count(table: string, owner?: string): number {
  const row = owner
    ? db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE owner_session_id = ?`).get(owner)
    : db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get();
  return Number(row?.n);
}

describe("secrets", () => {
  it("creates at least 256 random bits, base64url, and different values each time", () => {
    const a = newSecret();
    const b = newSecret();
    expect(a.length).toBeGreaterThanOrEqual(43); // 32 bytes in base64url
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a).not.toBe(b);
  });
});

describe("daily reset boundary (JST 03:00 = UTC 18:00 previous day)", () => {
  it("returns the most recent JST 03:00 at or before the given time", () => {
    // 2026-12-25 10:00 JST -> 2026-12-25 03:00 JST = 2026-12-24T18:00Z
    expect(lastDailyReset(Date.parse("2026-12-25T01:00:00Z"))).toBe(Date.parse("2026-12-24T18:00:00Z"));
    // 2026-12-26 05:00 JST -> 2026-12-26 03:00 JST = 2026-12-25T18:00Z
    expect(lastDailyReset(Date.parse("2026-12-25T20:00:00Z"))).toBe(Date.parse("2026-12-25T18:00:00Z"));
  });

  it("is exactly at 03:00 JST when the time equals the boundary", () => {
    const boundary = Date.parse("2026-12-24T18:00:00Z");
    expect(lastDailyReset(boundary)).toBe(boundary);
  });
});

describe("session validity (11.3)", () => {
  // 10:00Z is 19:00 JST, after the 03:00 JST reset of the same day, so 11-hour-old
  // sessions are still after the reset and only the timeouts decide.
  const now = Date.parse("2026-12-25T10:00:00Z");
  const base: SessionRecord = {
    id: "s",
    csrfToken: "c",
    createdAt: now - 10 * MINUTE,
    lastSeenAt: now - 10 * MINUTE,
  };

  it("accepts a fresh session", () => {
    expect(isSessionValid(base, now)).toBe(true);
  });

  it("rejects a session idle for 30 minutes or more", () => {
    expect(isSessionValid({ ...base, lastSeenAt: now - 30 * MINUTE }, now)).toBe(false);
    expect(isSessionValid({ ...base, lastSeenAt: now - 29 * MINUTE }, now)).toBe(true);
  });

  it("rejects a session older than 12 hours even if it is active", () => {
    expect(isSessionValid({ ...base, createdAt: now - 12 * HOUR, lastSeenAt: now }, now)).toBe(false);
    expect(isSessionValid({ ...base, createdAt: now - 11 * HOUR, lastSeenAt: now }, now)).toBe(true);
  });

  it("rejects a session issued before the last daily reset", () => {
    // 2 hours after the JST 03:00 reset of 2026-12-26, so the 12-hour rule does not apply.
    const later = Date.parse("2026-12-25T20:00:00Z");
    const reset = lastDailyReset(later);
    expect(reset).toBe(Date.parse("2026-12-25T18:00:00Z"));
    expect(isSessionValid({ ...base, createdAt: reset - 1, lastSeenAt: later }, later)).toBe(false);
    expect(isSessionValid({ ...base, createdAt: reset, lastSeenAt: later }, later)).toBe(true);
  });
});

describe("createSession and template copy (11.2)", () => {
  it("creates a session with a CSRF token and copies the sample corridor for it", async () => {
    const session = await createSession(d1, Date.parse("2026-12-25T01:00:00Z"));
    expect(session.id.length).toBeGreaterThanOrEqual(43);
    expect(session.csrfToken.length).toBeGreaterThanOrEqual(43);
    expect(count("session")).toBe(1);
    expect(count("room", session.id)).toBe(20);
    expect(count("node", session.id)).toBe(13);
    expect(count("exit_status", session.id)).toBe(2);
  });

  it("gives two sessions separate rows with distinct IDs", async () => {
    const a = await createSession(d1, 1_000);
    const b = await createSession(d1, 1_000);
    expect(count("room", a.id)).toBe(20);
    expect(count("room", b.id)).toBe(20);
    expect(count("room")).toBe(40);
    const nodeIds = db.prepare("SELECT id FROM node").all().map((r) => String(r.id));
    expect(new Set(nodeIds).size).toBe(nodeIds.length);
  });

  it("loads a session by ID and returns null for an unknown ID", async () => {
    const session = await createSession(d1, 1_000);
    expect((await loadSession(d1, session.id))?.csrfToken).toBe(session.csrfToken);
    expect(await loadSession(d1, "missing")).toBeNull();
  });
});

describe("endSession and resetAllData (11.3, 14.3)", () => {
  it("ends one session and removes its rows only", async () => {
    const a = await createSession(d1, 1_000);
    const b = await createSession(d1, 1_000);
    await endSession(d1, a.id);
    expect(await loadSession(d1, a.id)).toBeNull();
    expect(count("room", a.id)).toBe(0);
    expect(count("node", a.id)).toBe(0);
    expect(count("room", b.id)).toBe(20);
  });

  it("removes every row of every table when the daily reset runs", async () => {
    await createSession(d1, 1_000);
    await createSession(d1, 1_000);
    await resetAllData(d1);
    for (const table of ["session", "floor", "node", "edge", "room", "landmark", "marker", "exit_status", "inspection"]) {
      expect(count(table)).toBe(0);
    }
  });
});
