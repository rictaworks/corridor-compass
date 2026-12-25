import { describe, expect, it } from "vitest";
import { findRoom } from "../../src/core/findRoom";
import { samplePlan } from "./fixtures";

describe("findRoom (6.4)", () => {
  it("finds a room by exact number and returns its node, side, and floor", () => {
    const result = findRoom("202", samplePlan());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.roomId).toBe("r-202");
    expect(result.value.nodeId).toBe("n-b01");
    expect(result.value.side).toBe("right");
    expect(result.value.floorId).toBe("f-2f");
  });

  it("does not match a prefix or a near number", () => {
    expect(findRoom("20", samplePlan())).toEqual({ ok: false, error: "ROOM_NOT_FOUND" });
    expect(findRoom("2011", samplePlan())).toEqual({ ok: false, error: "ROOM_NOT_FOUND" });
  });

  it("keeps leading zeros significant", () => {
    expect(findRoom("0202", samplePlan())).toEqual({ ok: false, error: "ROOM_NOT_FOUND" });
  });

  it("returns ROOM_AMBIGUOUS when two rooms share a number", () => {
    const plan = samplePlan({
      rooms: [
        { id: "a", nodeId: "n-b01", roomNumber: "201", side: "left", sortOrder: 1 },
        { id: "b", nodeId: "n-b02", roomNumber: "201", side: "right", sortOrder: 2 },
      ],
    });
    expect(findRoom("201", plan)).toEqual({ ok: false, error: "ROOM_AMBIGUOUS" });
  });

  it("searches rooms on every floor in the plan", () => {
    const plan = samplePlan({
      floors: [
        { id: "f-2f", label: "2F", sortOrder: 2 },
        { id: "f-3f", label: "3F", sortOrder: 3 },
      ],
      nodes: [
        ...samplePlan().nodes,
        { id: "n-3-b01", floorId: "f-3f", kind: "bay", bayName: "3F Bay 01", x: 0, y: 5, sortOrder: 9 },
      ],
      rooms: [
        ...samplePlan().rooms,
        { id: "r-301", nodeId: "n-3-b01", roomNumber: "301", side: "left", sortOrder: 9 },
      ],
    });
    const result = findRoom("301", plan);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.floorId).toBe("f-3f");
  });
});
