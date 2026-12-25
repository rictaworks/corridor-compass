import type { Result, Turn } from "./types";

// 6.6 relativeTurn and the first-step rule. Pure.
// Bearings are degrees clockwise from north, in [0, 360).

function normalize(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function relativeTurn(baseDeg: number, moveDeg: number): Turn {
  // 2. Difference in [0, 360).
  const diff = normalize(moveDeg - baseDeg);
  // 3. Bands.
  if (diff < 45 || diff >= 315) return "front";
  if (diff < 135) return "right";
  if (diff < 225) return "back";
  return "left";
}

// 6.6 step 4. From the marker, the first step must be left or right of the reader.
export function firstStepTurn(facingDeg: number, moveDeg: number): Result<"left" | "right"> {
  const turn = relativeTurn(facingDeg, moveDeg);
  if (turn === "left" || turn === "right") return { ok: true, value: turn };
  return { ok: false, error: "MARKER_ORIENTATION_INVALID" };
}
