import type { ErrorCode } from "./errors";
import type { Result } from "./types";

// Tracing (requirements.md section 7). Domain Core functions stay pure: the
// caller supplies a sink, and traceCall reports entry and exit around a call.
// Events never carry room numbers or other inputs, only the function name
// and the result kind.

export interface TraceEnter {
  readonly traceId: string;
  readonly fn: string;
  readonly phase: "enter";
}

export interface TraceExit {
  readonly traceId: string;
  readonly fn: string;
  readonly phase: "exit";
  readonly resultKind: "ok" | ErrorCode;
}

export type TraceEvent = TraceEnter | TraceExit;
export type TraceSink = (event: TraceEvent) => void;

export function traceCall<T>(
  sink: TraceSink,
  traceId: string,
  fn: string,
  call: () => Result<T>,
): Result<T> {
  sink({ traceId, fn, phase: "enter" });
  const result = call();
  sink({ traceId, fn, phase: "exit", resultKind: result.ok ? "ok" : result.error });
  return result;
}
