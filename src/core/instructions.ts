import type { Side } from "./types";

// Instruction parts (6.7 step 7): kind and value only. The UI maps them to text.

export type InstructionPart =
  | { readonly kind: "FIRST_STEP"; readonly value: "left" | "right" }
  | { readonly kind: "STRAIGHT"; readonly value: { readonly bays: number; readonly meters: number } }
  | { readonly kind: "TURN"; readonly value: "left" | "right" }
  | { readonly kind: "LANDMARK"; readonly value: string }
  | { readonly kind: "ROOM"; readonly value: { readonly side: Side; readonly bayName: string } }
  | { readonly kind: "SAME_BAY"; readonly value: { readonly side: Side; readonly bayName: string } }
  | { readonly kind: "FLOOR_CHANGE"; readonly value: string }
  | { readonly kind: "EXIT"; readonly value: string }
  | { readonly kind: "ELEVATOR_HALL" }
  | { readonly kind: "LAST_CHANGED"; readonly value: number };

export interface Path {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
  readonly totalM: number;
}

export interface Guidance {
  readonly parts: readonly InstructionPart[];
  readonly totalM: number;
}
