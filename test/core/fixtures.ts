import type { FloorPlan } from "../../src/core/types";

// A small plan used by the Domain Core tests.
// Corridor runs north (bearing 0) from the elevator hall at y=0 to the north exit at y=15.
// Marker M-1 sits at bay 01 and faces west (270): perpendicular to the corridor,
// so the corridor runs to the reader's left and right (requirements.md 6.6 step 4).
export function samplePlan(overrides: Partial<FloorPlan> = {}): FloorPlan {
  return {
    floors: [{ id: "f-2f", label: "2F", sortOrder: 2 }],
    nodes: [
      { id: "n-eh", floorId: "f-2f", kind: "elevator_hall", bayName: null, x: 0, y: 0, sortOrder: 1 },
      { id: "n-b01", floorId: "f-2f", kind: "bay", bayName: "Bay 01", x: 0, y: 5, sortOrder: 2 },
      { id: "n-b02", floorId: "f-2f", kind: "bay", bayName: "Bay 02", x: 0, y: 10, sortOrder: 3 },
      { id: "n-exit-n", floorId: "f-2f", kind: "exit", bayName: null, x: 0, y: 15, sortOrder: 4 },
    ],
    edges: [
      { id: "e1", floorId: "f-2f", fromNodeId: "n-eh", toNodeId: "n-b01", lengthM: 5, bearingDeg: 0, baysCrossed: 1 },
      { id: "e2", floorId: "f-2f", fromNodeId: "n-b01", toNodeId: "n-b02", lengthM: 5, bearingDeg: 0, baysCrossed: 1 },
      { id: "e3", floorId: "f-2f", fromNodeId: "n-b02", toNodeId: "n-exit-n", lengthM: 5, bearingDeg: 0, baysCrossed: 0 },
    ],
    rooms: [
      { id: "r-201", nodeId: "n-b01", roomNumber: "201", side: "left", sortOrder: 1 },
      { id: "r-202", nodeId: "n-b01", roomNumber: "202", side: "right", sortOrder: 2 },
      { id: "r-203", nodeId: "n-b02", roomNumber: "203", side: "left", sortOrder: 3 },
    ],
    landmarks: [],
    markers: [
      { id: "M-1", nodeId: "n-b01", facingDeg: 270, retired: false },
      { id: "M-RETIRED", nodeId: "n-b01", facingDeg: 270, retired: true },
      { id: "M-ORPHAN", nodeId: "n-missing", facingDeg: 270, retired: false },
    ],
    exitStatuses: [{ nodeId: "n-exit-n", available: true, changedAt: 0 }],
    ...overrides,
  };
}
