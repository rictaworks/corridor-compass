import type { ErrorCode } from "./errors";

// Domain Core model (requirements.md section 15). camelCase, no storage or UI types.

export type NodeKind = "bay" | "junction" | "elevator_hall" | "exit";
export type Side = "left" | "right";
export type Turn = "front" | "right" | "back" | "left";

export interface Floor {
  readonly id: string;
  readonly label: string;
  readonly sortOrder: number;
}

export interface Node {
  readonly id: string;
  readonly floorId: string;
  readonly kind: NodeKind;
  readonly bayName: string | null;
  readonly x: number;
  readonly y: number;
  readonly sortOrder: number;
}

export interface Edge {
  readonly id: string;
  readonly floorId: string;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly lengthM: number;
  readonly bearingDeg: number;
  readonly baysCrossed: number;
}

export interface Room {
  readonly id: string;
  readonly nodeId: string;
  readonly roomNumber: string;
  readonly side: Side;
  readonly sortOrder: number;
}

export interface Landmark {
  readonly id: string;
  readonly nodeId: string;
  readonly name: string;
}

export interface Marker {
  readonly id: string;
  readonly nodeId: string;
  readonly facingDeg: number;
  readonly retired: boolean;
}

export interface Inspection {
  readonly id: string;
  readonly nodeId: string;
  readonly lighting: "normal" | "dimmed";
  readonly visibility: "visible" | "partial" | "not_visible";
  readonly inspectedAt: number;
}

export interface ExitStatus {
  readonly nodeId: string;
  readonly available: boolean;
  readonly changedAt: number;
}

export interface FloorPlan {
  readonly floors: readonly Floor[];
  readonly nodes: readonly Node[];
  readonly edges: readonly Edge[];
  readonly rooms: readonly Room[];
  readonly landmarks: readonly Landmark[];
  readonly markers: readonly Marker[];
  readonly exitStatuses: readonly ExitStatus[];
}

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: ErrorCode };

export type { ErrorCode };
