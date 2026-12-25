import { latestInspectionAt } from "./inspectionLatest";
import type { FloorPlan, Inspection } from "./types";

// 6.10 summarizeInspections. Pure.
// Category priority: a recorded "not visible" is action required even if the other lighting
// condition is missing; a recorded "partial" needs a check; a missing condition is not inspected.

export type InspectionCategory = "ACTION_REQUIRED" | "CHECK_NEEDED" | "NOT_INSPECTED" | "OK";

export interface InspectionSummary {
  readonly nodeId: string;
  readonly floorId: string;
  readonly bayName: string;
  readonly category: InspectionCategory;
}

const ORDER: readonly InspectionCategory[] = ["ACTION_REQUIRED", "CHECK_NEEDED", "NOT_INSPECTED", "OK"];

export function summarizeInspections(plan: FloorPlan, records: readonly Inspection[], atTime: number): InspectionSummary[] {
  const floorOrder = new Map(plan.floors.map((f) => [f.id, f.sortOrder]));
  const bays = plan.nodes
    .filter((n) => n.kind === "bay")
    .slice()
    .sort((a, b) => (floorOrder.get(a.floorId) ?? 0) - (floorOrder.get(b.floorId) ?? 0) || a.sortOrder - b.sortOrder);

  const summaries = bays.map((bay) => {
    const visibilities = (["normal", "dimmed"] as const)
      .map((lighting) => latestInspectionAt(records, bay.id, lighting, atTime))
      .filter((r): r is Inspection => r !== undefined)
      .map((r) => r.visibility);

    let category: InspectionCategory;
    if (visibilities.includes("not_visible")) category = "ACTION_REQUIRED";
    else if (visibilities.includes("partial")) category = "CHECK_NEEDED";
    else if (visibilities.length < 2) category = "NOT_INSPECTED";
    else category = "OK";

    return { nodeId: bay.id, floorId: bay.floorId, bayName: bay.bayName ?? "", category };
  });

  // Stable sort: category order first; the floor and bay order from above is kept within a category.
  return summaries.slice().sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
}
