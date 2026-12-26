import type { Context, Hono } from "hono";
import { guideToElevator } from "../../core/guideToElevator";
import { guideToExit } from "../../core/guideToExit";
import { guideToRoom } from "../../core/guideToRoom";
import { describeLocation, type RoomRange } from "../../core/describeLocation";
import { floorHasDefects } from "../../core/validateFloorPlan";
import { resolveMarker } from "../../core/resolveMarker";
import { traceCall, type TraceSink } from "../../core/trace";
import type { ErrorCode } from "../../core/errors";
import type { FloorPlan, Result } from "../../core/types";
import type { AppEnv } from "../middleware";
import { loadFloorPlan } from "../planRepo";
import { message, messages } from "../i18n";
import { markerScreen, routeFormScreen, routeScreen, stateScreen, type MarkerView } from "../render/guestScreens";
import { normalizeRoomNumber } from "../../core/normalizeRoomNumber";
import { renderError, renderParts } from "../render/text";
import { escapeHtml, page } from "../render/html";

// Guest screens and read-only APIs (instructions.md 5.1, 10.1, 10.2). None of these change state.
// The room number is read from the request, used for the calculation, and never stored or logged.

type ErrorStatus = 404 | 409 | 422;
type Failure = { ok: false; status: ErrorStatus; code: ErrorCode | "FLOOR_UNAVAILABLE" };
type Ready = { ok: true; plan: FloorPlan; markerId: string };

// Trace events carry function names and result kinds only (instructions.md 7).
const traceSink: TraceSink = (event) => {
  console.log(JSON.stringify(event));
};

const NOT_FOUND_CODES = new Set<ErrorCode>(["MARKER_NOT_FOUND", "MARKER_RETIRED", "MARKER_ORPHANED"]);

// Heading for the states in app-ui/states.html that have one. Other errors show only their message.
function stateTitleKey(code: string): string | undefined {
  if (code === "FLOOR_UNAVAILABLE") return "state.floorTitle";
  if (code === "EXIT_UNAVAILABLE") return "state.noExitTitle";
  return undefined;
}

function statusFor(code: ErrorCode | "FLOOR_UNAVAILABLE"): ErrorStatus {
  if (code === "FLOOR_UNAVAILABLE") return 409;
  if (NOT_FOUND_CODES.has(code as ErrorCode)) return 404;
  return 422;
}

// Loads this session's plan, then refuses a marker that is unknown, retired, orphaned, or on a
// floor with defects. A foreign marker is unknown to this session, so it gets the same answer.
async function readyMarker(c: Context<AppEnv>, markerId: string): Promise<Ready | Failure> {
  const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
  const marker = resolveMarker(markerId, plan);
  if (!marker.ok) return { ok: false, status: statusFor(marker.error), code: marker.error };
  if (floorHasDefects(plan, marker.value.floorId)) return { ok: false, status: 409, code: "FLOOR_UNAVAILABLE" };
  return { ok: true, plan, markerId };
}

function traced<T>(name: string, call: () => Result<T>): Result<T> {
  return traceCall(traceSink, crypto.randomUUID(), name, call);
}

function rangeText(range: RoomRange | null): string {
  if (!range) return message(messages, "marker.noRooms");
  return range.first === range.last ? range.first : `${range.first}–${range.last}`;
}

function failureHtml(code: ErrorCode | "FLOOR_UNAVAILABLE"): string {
  return `<p class="error">${escapeHtml(renderError(code, messages))}</p>
<p class="safety">${escapeHtml(message(messages, "safety.notice"))}</p>`;
}

function html(c: Context<AppEnv>, status: ErrorStatus | 200, title: string, body: string, theme: "dark" | "light" = "dark"): Response {
  c.header("Cache-Control", "no-store");
  return c.html(page(title, body, { theme }), status);
}

// Nearest usable exit for a sign, in the shape the screens use.
function exitViewOf(markerId: string, plan: FloorPlan): MarkerView["exit"] {
  const exit = traced("guideToExit", () => guideToExit(markerId, plan));
  if (!exit.ok) {
    const text = renderError(exit.error, messages);
    if (exit.error !== "EXIT_UNAVAILABLE") return { ok: false, text };
    return { ok: false, text, title: messages["state.noExitTitle"] ?? "" };
  }
  return {
    ok: true,
    lines: renderParts(exit.value.parts.filter((part) => part.kind !== "LAST_CHANGED"), messages),
    meters: Math.round(exit.value.totalM),
    changedAt: lastChanged(exit.value.parts),
  };
}

// The floor label of the sign's floor.
function resolvedFloor(markerId: string, plan: FloorPlan): string {
  const resolved = resolveMarker(markerId, plan);
  if (!resolved.ok) return "";
  return plan.floors.find((f) => f.id === resolved.value.floorId)?.label ?? "";
}

// The time of the last availability change, from the LAST_CHANGED part (0 when never changed).
function lastChanged(parts: readonly { kind: string; value?: unknown }[]): number {
  const part = parts.find((p) => p.kind === "LAST_CHANGED");
  return typeof part?.value === "number" ? part.value : 0;
}

export function registerGuestRoutes(app: Hono<AppEnv>): void {
  // ---- Pages --------------------------------------------------------------

  app.get("/m/:markerId", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return html(c, ready.status, messages["app.name"] ?? "", failureHtml(ready.code), "dark");
    const resolved = resolveMarker(markerId, ready.plan);
    if (!resolved.ok) return html(c, 404, messages["app.name"] ?? "", failureHtml(resolved.error), "dark");
    const location = describeLocation(resolved.value, ready.plan);
    const exitView = exitViewOf(markerId, ready.plan);
    const body = markerScreen(
      {
        markerId,
        floorLabel: location.floorLabel,
        bayName: location.bayName ?? "",
        leftText: rangeText(location.left),
        rightText: rangeText(location.right),
        landmarks: location.landmarks,
        exit: exitView,
      },
      messages,
    );
    // The light theme is the same page, selected with ?theme=light (app-ui/marker-light.html).
    const theme = c.req.query("theme") === "light" ? "light" : "dark";
    return html(c, 200, messages["app.name"] ?? "", body, theme);
  });

  app.get("/m/:markerId/route", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return html(c, ready.status, messages["app.name"] ?? "", stateScreen(markerId, renderError(ready.code, messages), messages));
    const elevator = traced("guideToElevator", () => guideToElevator(markerId, ready.plan));
    const steps = elevator.ok ? renderParts(elevator.value.parts, messages) : [renderError(elevator.error, messages)];
    return html(c, 200, messages["app.name"] ?? "", routeFormScreen(markerId, steps, messages), "dark");
  });

  app.post("/m/:markerId/route", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return html(c, ready.status, messages["app.name"] ?? "", stateScreen(markerId, renderError(ready.code, messages), messages));
    const form = await c.req.parseBody();
    const input = typeof form.roomNumber === "string" ? form.roomNumber : "";
    const result = traced("guideToRoom", () => guideToRoom(markerId, input, ready.plan));
    if (!result.ok) {
      const retryHref = result.error === "ROOM_NOT_FOUND" ? `/m/${markerId}/route` : undefined;
      const titleKey = stateTitleKey(result.error);
      return html(c, statusFor(result.error), messages["app.name"] ?? "", stateScreen(markerId, renderError(result.error, messages), messages, true, retryHref, titleKey));
    }
    const parts = result.value.parts;
    const first = parts[0];
    const hasFirst = first?.kind === "FIRST_STEP";
    const firstStep =
      first?.kind === "FIRST_STEP"
        ? message(messages, "route.goDirection", { direction: message(messages, `direction.${first.value}`) })
        : renderParts(parts, messages)[0] ?? "";
    const lines = renderParts(hasFirst ? parts.slice(1) : parts, messages);
    const bays = parts.reduce((sum, part) => (part.kind === "STRAIGHT" ? sum + part.value.bays : sum), 0);
    const room = normalizeRoomNumber(input);
    const exitView = exitViewOf(markerId, ready.plan);
    const body = routeScreen(
      {
        markerId,
        floorLabel: resolvedFloor(markerId, ready.plan),
        room: room.ok ? room.value : input,
        firstStep,
        steps: lines,
        meters: Math.round(result.value.totalM),
        bays,
        exit: exitView,
      },
      messages,
    );
    return html(c, 200, messages["app.name"] ?? "", body, "dark");
  });

  // ---- JSON API (10.2) ----------------------------------------------------

  app.get("/api/markers/:markerId/location", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return c.json({ error: ready.code }, ready.status);
    const resolved = resolveMarker(markerId, ready.plan);
    if (!resolved.ok) return c.json({ error: resolved.error }, 404);
    return c.json(describeLocation(resolved.value, ready.plan));
  });

  app.get("/api/markers/:markerId/route/elevator", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return c.json({ error: ready.code }, ready.status);
    const result = traced("guideToElevator", () => guideToElevator(markerId, ready.plan));
    if (!result.ok) return c.json({ error: result.error }, 422);
    return c.json(result.value);
  });

  app.get("/api/markers/:markerId/route/exit", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return c.json({ error: ready.code }, ready.status);
    const result = traced("guideToExit", () => guideToExit(markerId, ready.plan));
    if (!result.ok) return c.json({ error: result.error }, 422);
    return c.json(result.value);
  });

  // The room number arrives in the body (JSON or form). It is not stored and not logged.
  app.post("/api/markers/:markerId/route/room", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return c.json({ error: ready.code }, ready.status);
    const body = await readRoomBody(c);
    const result = traced("guideToRoom", () => guideToRoom(markerId, body, ready.plan));
    if (!result.ok) return c.json({ error: result.error }, statusFor(result.error));
    return c.json(result.value);
  });
}

async function readRoomBody(c: Context<AppEnv>): Promise<string> {
  const type = c.req.header("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const parsed: unknown = await c.req.json();
      if (parsed !== null && typeof parsed === "object" && "roomNumber" in parsed) {
        const value = (parsed as { roomNumber: unknown }).roomNumber;
        return typeof value === "string" ? value : "";
      }
      return "";
    }
    const form = await c.req.parseBody();
    return typeof form.roomNumber === "string" ? form.roomNumber : "";
  } catch {
    return "";
  }
}
