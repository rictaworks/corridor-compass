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
import type { Guidance } from "../../core/instructions";
import type { AppEnv } from "../middleware";
import { loadFloorPlan } from "../planRepo";
import { message, messages } from "../i18n";
import { markerScreen } from "../render/guestScreens";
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

function guidanceLines(guidance: Guidance): string {
  const items = renderParts(guidance.parts, messages).map((line) => `<li>${escapeHtml(line)}</li>`);
  return `<ol class="steps">${items.join("")}</ol>`;
}

function roomForm(markerId: string): string {
  return `<form method="post" action="/m/${escapeHtml(markerId)}/route" class="room-form">
<label for="roomNumber">${escapeHtml(message(messages, "marker.roomForm.label"))}</label>
<input id="roomNumber" name="roomNumber" type="text" inputmode="numeric" autocomplete="off" maxlength="16" required>
<button type="submit">${escapeHtml(message(messages, "marker.roomForm.submit"))}</button>
</form>`;
}

function html(c: Context<AppEnv>, status: ErrorStatus | 200, title: string, body: string, theme: "dark" | "light" = "dark"): Response {
  c.header("Cache-Control", "no-store");
  return c.html(page(title, body, { theme }), status);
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
    const exit = traced("guideToExit", () => guideToExit(markerId, ready.plan));
    const exitView = exit.ok
      ? {
          ok: true as const,
          // The last-change time is shown on its own line below the steps.
          lines: renderParts(exit.value.parts.filter((part) => part.kind !== "LAST_CHANGED"), messages),
          meters: Math.round(exit.value.totalM),
          changedAt: lastChanged(exit.value.parts),
        }
      : { ok: false as const, text: renderError(exit.error, messages) };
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
    return html(c, 200, messages["app.name"] ?? "", body, "dark");
  });

  app.get("/m/:markerId/route", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return html(c, ready.status, messages["app.name"] ?? "", failureHtml(ready.code));
    const elevator = traced("guideToElevator", () => guideToElevator(markerId, ready.plan));
    const elevatorBody = elevator.ok ? guidanceLines(elevator.value) : `<p>${escapeHtml(renderError(elevator.error, messages))}</p>`;
    return html(
      c,
      200,
      messages["app.name"] ?? "",
      `<h1>${escapeHtml(message(messages, "route.room.title"))}</h1>
${roomForm(markerId)}
<h2>${escapeHtml(message(messages, "route.elevator.title"))}</h2>
${elevatorBody}
<p><a href="/m/${escapeHtml(markerId)}">${escapeHtml(message(messages, "route.back"))}</a></p>`,
    );
  });

  app.post("/m/:markerId/route", async (c) => {
    const markerId = c.req.param("markerId");
    const ready = await readyMarker(c, markerId);
    if (!ready.ok) return html(c, ready.status, messages["app.name"] ?? "", failureHtml(ready.code));
    const form = await c.req.parseBody();
    const input = typeof form.roomNumber === "string" ? form.roomNumber : "";
    const result = traced("guideToRoom", () => guideToRoom(markerId, input, ready.plan));
    const resultBody = result.ok ? guidanceLines(result.value) : `<p class="error">${escapeHtml(renderError(result.error, messages))}</p>`;
    return html(
      c,
      result.ok ? 200 : 422,
      messages["app.name"] ?? "",
      `<h1>${escapeHtml(message(messages, "route.room.title"))}</h1>
${roomForm(markerId)}
${resultBody}
<p><a href="/m/${escapeHtml(markerId)}">${escapeHtml(message(messages, "route.back"))}</a></p>`,
    );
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
