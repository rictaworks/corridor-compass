import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openMigratedDatabase } from "./db/helpers";

interface SampleCorridor {
  floors: Array<{ id: string; label: string; sort_order: number }>;
  nodes: Array<{
    id: string;
    floor_id: string;
    kind: string;
    bay_name: string | null;
    x_m: number;
    y_m: number;
    sort_order: number;
  }>;
  edges: Array<{
    id: string;
    floor_id: string;
    from_node_id: string;
    to_node_id: string;
    length_m: number;
    bearing_deg: number;
    bays_crossed: number;
  }>;
  rooms: Array<{ id: string; node_id: string; room_number: string; side: string; sort_order: number }>;
  landmarks: Array<{ id: string; node_id: string; name: string }>;
  exit_statuses: Array<{ node_id: string; available: number; changed_at: number }>;
}

const sample: SampleCorridor = JSON.parse(
  readFileSync(join(process.cwd(), "src", "web", "sample-corridor.json"), "utf8"),
) as SampleCorridor;

describe("sample corridor template", () => {
  it("has one floor with 10 bays, one elevator hall and two exits", () => {
    expect(sample.floors).toHaveLength(1);
    const kinds = sample.nodes.map((node) => node.kind);
    expect(kinds.filter((kind) => kind === "bay")).toHaveLength(10);
    expect(kinds.filter((kind) => kind === "elevator_hall")).toHaveLength(1);
    expect(kinds.filter((kind) => kind === "exit")).toHaveLength(2);
  });

  it("gives each bay a unique name and no bay_name to other kinds", () => {
    const bays = sample.nodes.filter((node) => node.kind === "bay");
    const names = new Set(bays.map((bay) => bay.bay_name));
    expect(names.size).toBe(10);
    for (const node of sample.nodes.filter((n) => n.kind !== "bay")) {
      expect(node.bay_name).toBeNull();
    }
  });

  it("has two rooms per bay, one on each side, with unique room numbers", () => {
    for (const bay of sample.nodes.filter((node) => node.kind === "bay")) {
      const rooms = sample.rooms.filter((room) => room.node_id === bay.id);
      expect(rooms.map((room) => room.side).sort()).toEqual(["left", "right"]);
    }
    const numbers = sample.rooms.map((room) => room.room_number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it("references only nodes that exist, in every table", () => {
    const nodeIds = new Set(sample.nodes.map((node) => node.id));
    for (const edge of sample.edges) {
      expect(nodeIds.has(edge.from_node_id)).toBe(true);
      expect(nodeIds.has(edge.to_node_id)).toBe(true);
    }
    for (const room of sample.rooms) expect(nodeIds.has(room.node_id)).toBe(true);
    for (const landmark of sample.landmarks) expect(nodeIds.has(landmark.node_id)).toBe(true);
    for (const status of sample.exit_statuses) expect(nodeIds.has(status.node_id)).toBe(true);
  });

  it("marks both exits as available at the start", () => {
    const exitIds = sample.nodes.filter((node) => node.kind === "exit").map((node) => node.id);
    expect(sample.exit_statuses.map((status) => status.node_id).sort()).toEqual([...exitIds].sort());
    for (const status of sample.exit_statuses) expect(status.available).toBe(1);
  });

  it("uses fictional names only: no landmark or bay name is a real facility", () => {
    const text = JSON.stringify(sample).toLowerCase();
    for (const word of ["hotel", "inn", "resort", "ltd", "inc"]) {
      expect(text.includes(word)).toBe(false);
    }
  });

  it("loads into the D1 schema without constraint errors", () => {
    const db = openMigratedDatabase();
    db.prepare("INSERT INTO session (id, csrf_token, created_at, last_seen_at) VALUES ('s', 'c', 1, 1)").run();
    const floor = sample.floors[0];
    if (!floor) throw new Error("sample must have a floor");
    db.prepare("INSERT INTO floor (id, owner_session_id, label, sort_order) VALUES (?, 's', ?, ?)").run(
      floor.id,
      floor.label,
      floor.sort_order,
    );
    for (const node of sample.nodes) {
      db.prepare(
        "INSERT INTO node (id, owner_session_id, floor_id, kind, bay_name, x_m, y_m, sort_order) VALUES (?, 's', ?, ?, ?, ?, ?, ?)",
      ).run(node.id, node.floor_id, node.kind, node.bay_name, node.x_m, node.y_m, node.sort_order);
    }
    for (const edge of sample.edges) {
      db.prepare(
        "INSERT INTO edge (id, owner_session_id, floor_id, from_node_id, to_node_id, length_m, bearing_deg, bays_crossed) VALUES (?, 's', ?, ?, ?, ?, ?, ?)",
      ).run(edge.id, edge.floor_id, edge.from_node_id, edge.to_node_id, edge.length_m, edge.bearing_deg, edge.bays_crossed);
    }
    for (const room of sample.rooms) {
      db.prepare(
        "INSERT INTO room (id, owner_session_id, node_id, room_number, side, sort_order) VALUES (?, 's', ?, ?, ?, ?)",
      ).run(room.id, room.node_id, room.room_number, room.side, room.sort_order);
    }
    for (const landmark of sample.landmarks) {
      db.prepare("INSERT INTO landmark (id, owner_session_id, node_id, name) VALUES (?, 's', ?, ?)").run(
        landmark.id,
        landmark.node_id,
        landmark.name,
      );
    }
    for (const status of sample.exit_statuses) {
      db.prepare(
        "INSERT INTO exit_status (node_id, owner_session_id, available, changed_at) VALUES (?, 's', ?, ?)",
      ).run(status.node_id, status.available, status.changed_at);
    }
    const count = db.prepare("SELECT COUNT(*) AS n FROM room").get();
    expect(Number(count?.n)).toBe(20);
    db.close();
  });
});
