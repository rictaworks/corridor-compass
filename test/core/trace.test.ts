import { describe, expect, it } from "vitest";
import { traceCall, type TraceEvent } from "../../src/core/trace";
import { normalizeRoomNumber } from "../../src/core/normalizeRoomNumber";

describe("traceCall (7 tracing)", () => {
  it("records entry and exit with trace ID, function name, and result kind", () => {
    const events: TraceEvent[] = [];
    const sink = (event: TraceEvent) => events.push(event);
    const result = traceCall(sink, "trace-1", "normalizeRoomNumber", () => normalizeRoomNumber("205"));
    expect(result).toEqual({ ok: true, value: "205" });
    expect(events).toEqual([
      { traceId: "trace-1", fn: "normalizeRoomNumber", phase: "enter" },
      { traceId: "trace-1", fn: "normalizeRoomNumber", phase: "exit", resultKind: "ok" },
    ]);
  });

  it("records the error code as the result kind on failure", () => {
    const events: TraceEvent[] = [];
    traceCall((e) => events.push(e), "trace-2", "normalizeRoomNumber", () => normalizeRoomNumber(""));
    expect(events[1]).toEqual({ traceId: "trace-2", fn: "normalizeRoomNumber", phase: "exit", resultKind: "EMPTY_INPUT" });
  });

  it("never includes the room number in any event", () => {
    const events: TraceEvent[] = [];
    traceCall((e) => events.push(e), "trace-3", "normalizeRoomNumber", () => normalizeRoomNumber("20591"));
    expect(JSON.stringify(events)).not.toContain("20591");
  });
});
