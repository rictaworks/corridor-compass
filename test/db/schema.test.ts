import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { openMigratedDatabase } from "./helpers";

let db: DatabaseSync;

beforeEach(() => {
  db = openMigratedDatabase();
  db.prepare("INSERT INTO session (id, csrf_token, created_at, last_seen_at) VALUES (?, ?, 1, 1)").run("s1", "c1");
  db.prepare("INSERT INTO session (id, csrf_token, created_at, last_seen_at) VALUES (?, ?, 1, 1)").run("s2", "c2");
  db.prepare("INSERT INTO floor (id, owner_session_id, label, sort_order) VALUES (?, ?, ?, ?)").run("f1", "s1", "2F", 2);
  db.prepare("INSERT INTO floor (id, owner_session_id, label, sort_order) VALUES (?, ?, ?, ?)").run("f2", "s2", "2F", 2);
  db.prepare(
    "INSERT INTO node (id, owner_session_id, floor_id, kind, bay_name, x_m, y_m, sort_order) VALUES (?, ?, ?, 'bay', 'Bay 01', 0, 5, 1)",
  ).run("n1", "s1", "f1");
});

afterEach(() => {
  db.close();
});

function insertNode(id: string, kind: string, bayName: string | null) {
  db.prepare(
    "INSERT INTO node (id, owner_session_id, floor_id, kind, bay_name, x_m, y_m, sort_order) VALUES (?, ?, ?, ?, ?, 0, 0, 0)",
  ).run(id, "s1", "f1", kind, bayName);
}

describe("D1 schema (migrations/0001_init.sql)", () => {
  it("creates every table from requirements.md section 12", () => {
    const names = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((row) => String(row.name));
    expect(names).toEqual(
      expect.arrayContaining([
        "edge",
        "exit_status",
        "floor",
        "inspection",
        "landmark",
        "marker",
        "node",
        "room",
        "session",
      ]),
    );
  });

  it("rejects an invalid node kind", () => {
    expect(() => insertNode("bad-kind", "lobby", null)).toThrow();
  });

  it("requires bay_name for bays and forbids it for other kinds", () => {
    expect(() => insertNode("bay-without-name", "bay", null)).toThrow();
    expect(() => insertNode("exit-with-name", "exit", "Bay 99")).toThrow();
    expect(() => insertNode("exit-ok", "exit", null)).not.toThrow();
  });

  it("rejects an invalid room side and an invalid lighting value", () => {
    expect(() =>
      db
        .prepare("INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES (?, ?, ?, ?, ?, 0)")
        .run("r-bad", "s1", "n1", "201", "front"),
    ).toThrow();
    expect(() =>
      db
        .prepare(
          "INSERT INTO inspection (id, owner_session_id, node_id, lighting, visibility, inspected_at) VALUES (?, ?, ?, 'bright', 'visible', 1)",
        )
        .run("i-bad", "s1", "n1"),
    ).toThrow();
  });

  it("rejects a duplicate room number within one session", () => {
    const insert = db.prepare(
      "INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES (?, ?, ?, ?, 'left', 0)",
    );
    insert.run("r1", "s1", "n1", "201");
    expect(() => insert.run("r2", "s1", "n1", "201")).toThrow();
  });

  it("allows the same room number in another session", () => {
    db.prepare(
      "INSERT INTO node (id, owner_session_id, floor_id, kind, bay_name, x_m, y_m, sort_order) VALUES ('n2', 's2', 'f2', 'bay', 'Bay 01', 0, 5, 1)",
    ).run();
    db.prepare(
      "INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES ('r1', 's1', 'n1', '201', 'left', 0)",
    ).run();
    expect(() =>
      db
        .prepare(
          "INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES ('r2', 's2', 'n2', '201', 'left', 0)",
        )
        .run(),
    ).not.toThrow();
  });

  it("rejects a row that points to a missing node", () => {
    expect(() =>
      db
        .prepare("INSERT INTO landmark (id, owner_session_id, node_id, name) VALUES ('l1', 's1', 'missing', 'Flower table')")
        .run(),
    ).toThrow();
  });

  it("has an owner_session_id index on each owned table", () => {
    const tables = ["floor", "node", "edge", "room", "landmark", "marker", "exit_status", "inspection"];
    for (const table of tables) {
      const indexes = db.prepare(`PRAGMA index_list(${table})`).all().map((row) => String(row.name));
      expect(indexes.some((name) => name.includes("owner"))).toBe(true);
    }
  });
});
