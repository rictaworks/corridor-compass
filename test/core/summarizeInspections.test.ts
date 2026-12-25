import { describe, expect, it } from "vitest";
import { summarizeInspections } from "../../src/core/summarizeInspections";
import type { FloorPlan, Inspection, Node } from "../../src/core/types";
import { samplePlan } from "./fixtures";

function bay(number: string, sortOrder: number): Node {
  return { id: `n-b${number}`, floorId: "f-2f", kind: "bay", bayName: `Bay ${number}`, x: 0, y: sortOrder * 5, sortOrder };
}

function planWithBays(): FloorPlan {
  const base = samplePlan();
  return {
    ...base,
    nodes: [...base.nodes, bay("03", 5), bay("04", 6), bay("05", 7), bay("06", 8)],
  };
}

function record(nodeId: string, lighting: Inspection["lighting"], visibility: Inspection["visibility"], inspectedAt: number): Inspection {
  return { id: `${nodeId}-${lighting}-${inspectedAt}`, nodeId, lighting, visibility, inspectedAt };
}

describe("summarizeInspections (6.10)", () => {
  it("classifies each bay and orders by category, then floor and bay", () => {
    const records: Inspection[] = [
      // b01: both conditions visible -> OK
      record("n-b01", "normal", "visible", 10),
      record("n-b01", "dimmed", "visible", 20),
      // b02: one condition partly visible -> CHECK_NEEDED
      record("n-b02", "normal", "visible", 10),
      record("n-b02", "dimmed", "partial", 20),
      // b03: one condition not visible -> ACTION_REQUIRED (takes priority over a missing condition)
      record("n-b03", "normal", "not_visible", 10),
      record("n-b03", "dimmed", "visible", 20),
      // b04: only one condition recorded -> NOT_INSPECTED
      record("n-b04", "normal", "visible", 10),
      // b05 and b06 have no records -> NOT_INSPECTED
    ];
    const summary = summarizeInspections(planWithBays(), records, 100);
    expect(summary.map((s) => [s.bayName, s.category])).toEqual([
      ["Bay 03", "ACTION_REQUIRED"],
      ["Bay 02", "CHECK_NEEDED"],
      ["Bay 04", "NOT_INSPECTED"],
      ["Bay 05", "NOT_INSPECTED"],
      ["Bay 06", "NOT_INSPECTED"],
      ["Bay 01", "OK"],
    ]);
  });

  it("uses only the latest record at or before the reference time", () => {
    const records: Inspection[] = [
      record("n-b01", "normal", "visible", 10),
      record("n-b01", "dimmed", "visible", 20),
      // Later than the reference time: must be ignored.
      record("n-b01", "dimmed", "not_visible", 500),
    ];
    const summary = summarizeInspections(planWithBays(), records, 100);
    const b01 = summary.find((s) => s.nodeId === "n-b01");
    expect(b01?.category).toBe("OK");
  });

  it("takes the newest of several records for the same condition", () => {
    const records: Inspection[] = [
      record("n-b01", "normal", "not_visible", 10),
      record("n-b01", "normal", "visible", 30),
      record("n-b01", "dimmed", "visible", 20),
    ];
    const summary = summarizeInspections(planWithBays(), records, 100);
    expect(summary.find((s) => s.nodeId === "n-b01")?.category).toBe("OK");
  });

  it("lists only bays, not elevator halls or exits", () => {
    const summary = summarizeInspections(planWithBays(), [], 100);
    expect(summary.map((s) => s.nodeId)).not.toContain("n-eh");
    expect(summary.map((s) => s.nodeId)).not.toContain("n-exit-n");
  });
});
