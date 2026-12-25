import type { D1Database } from "@cloudflare/workers-types";
import { resetAllData } from "./session";

// Scheduled handler (requirements.md 14.3): runs at UTC 18:00, which is JST 03:00.
export async function runDailyReset(d1: D1Database): Promise<void> {
  await resetAllData(d1);
}
