import type { Inspection } from "./types";

// The newest record for one bay and lighting condition, at or before a reference time.
// Ties at the same time are broken by the larger record ID, so the result is the same every run.
export function latestInspectionAt(
  records: readonly Inspection[],
  nodeId: string,
  lighting: Inspection["lighting"],
  atTime: number,
): Inspection | undefined {
  let best: Inspection | undefined;
  for (const record of records) {
    if (record.nodeId !== nodeId || record.lighting !== lighting || record.inspectedAt > atTime) continue;
    if (best === undefined || record.inspectedAt > best.inspectedAt || (record.inspectedAt === best.inspectedAt && record.id > best.id)) {
      best = record;
    }
  }
  return best;
}
