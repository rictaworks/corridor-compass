import { describe, expect, it } from "vitest";
import { describeLocation } from "../../src/core/describeLocation";
import { resolveMarker } from "../../src/core/resolveMarker";
import { samplePlan } from "./fixtures";

describe("describeLocation (6.3)", () => {
  it("returns floor, bay name, and the room range on each side", () => {
    const plan = samplePlan();
    const marker = resolveMarker("M-1", plan);
    if (!marker.ok) throw new Error("fixture marker must resolve");
    expect(describeLocation(marker.value, plan)).toEqual({
      floorLabel: "2F",
      bayName: "Bay 01",
      landmarks: [],
      left: { first: "201", last: "201" },
      right: { first: "202", last: "202" },
    });
  });

  it("uses the first and last room by sort order when a side has several rooms", () => {
    const plan = samplePlan({
      rooms: [
        { id: "a", nodeId: "n-b01", roomNumber: "201", side: "left", sortOrder: 1 },
        { id: "b", nodeId: "n-b01", roomNumber: "203", side: "left", sortOrder: 3 },
        { id: "c", nodeId: "n-b01", roomNumber: "205", side: "left", sortOrder: 2 },
      ],
    });
    const marker = resolveMarker("M-1", plan);
    if (!marker.ok) throw new Error("fixture marker must resolve");
    const location = describeLocation(marker.value, plan);
    expect(location.left).toEqual({ first: "201", last: "203" });
    expect(location.right).toBeNull();
  });

  it("lists landmarks at the bay", () => {
    const plan = samplePlan({ landmarks: [{ id: "lm", nodeId: "n-b01", name: "Flower table" }] });
    const marker = resolveMarker("M-1", plan);
    if (!marker.ok) throw new Error("fixture marker must resolve");
    expect(describeLocation(marker.value, plan).landmarks).toEqual(["Flower table"]);
  });
});
