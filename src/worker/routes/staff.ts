import type { Context, Hono } from "hono";
import { describeLocation } from "../../core/describeLocation";
import { resolveMarker } from "../../core/resolveMarker";
import { markerOrientationOk, validateFloorPlan } from "../../core/validateFloorPlan";
import { summarizeInspections, type InspectionSummary } from "../../core/summarizeInspections";
import type { Inspection, FloorPlan } from "../../core/types";
import { markerQrSvg } from "../qr";
import { newSecret } from "../session";
import { saveFloor } from "../staffFloor";
import { guardWrites, type AppEnv } from "../middleware";
import { loadFloorPlan, markerByNode } from "../planRepo";
import { planTable } from "../render/homeScreens";
import { tokensScreen } from "../render/tokens";
import { message, messages } from "../i18n";
import { renderError } from "../render/text";
import { escapeHtml, page } from "../render/html";
import { bayOptions, csrfFields, defectLines, exitCard, floorStatus, floorSummary, markerRow, nav, printedAt, summaryTable } from "../render/staff";

// Staff screens and APIs (instructions.md 5.2, 10.1, 10.2). The demo does not authenticate staff
// (instructions.md 11.2): every change is limited to the caller's own session rows.

const LIGHTING = new Set(["normal", "dimmed"]);
const VISIBILITY = new Set(["visible", "partial", "not_visible"]);

type ApiStatus = 400 | 404 | 409 | 422 | 500;

function apiError(c: Context<AppEnv>, status: ApiStatus, error: string): Response {
  return c.json({ error }, status);
}

function staffPage(c: Context<AppEnv>, title: string, body: string): Response {
  c.header("Cache-Control", "no-store");
  return c.html(page(title, `${nav(messages, c.req.path)}\n${body}`), 200);
}

function bayList(plan: FloorPlan): Array<{ id: string; bayName: string }> {
  return plan.nodes
    .filter((n) => n.kind === "bay")
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((n) => ({ id: n.id, bayName: n.bayName ?? "" }));
}

function exitList(plan: FloorPlan): Array<{ id: string; number: number }> {
  return plan.nodes
    .filter((n) => n.kind === "exit")
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((n, i) => ({ id: n.id, number: i + 1 }));
}

async function loadInspections(c: Context<AppEnv>): Promise<Inspection[]> {
  const rows = await c.env.DB.prepare(
    "SELECT id, node_id, lighting, visibility, inspected_at FROM inspection WHERE owner_session_id = ?",
  )
    .bind(c.get("session").id)
    .all<{ id: string; node_id: string; lighting: "normal" | "dimmed"; visibility: "visible" | "partial" | "not_visible"; inspected_at: number }>();
  return rows.results.map((r) => ({
    id: r.id,
    nodeId: r.node_id,
    lighting: r.lighting,
    visibility: r.visibility,
    inspectedAt: r.inspected_at,
  }));
}

async function summaryFor(c: Context<AppEnv>, plan: FloorPlan): Promise<InspectionSummary[]> {
  return summarizeInspections(plan, await loadInspections(c), Date.now());
}

// ---- Writes (shared by the JSON API and the HTML forms) ----------------------

async function addMarker(c: Context<AppEnv>, fields: Record<string, unknown>): Promise<{ id: string } | { status: ApiStatus; error: string }> {
  const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
  const node = plan.nodes.find((n) => n.id === fields.nodeId);
  if (!node) return { status: 404, error: "NOT_FOUND" };
  if (node.kind !== "bay") return { status: 422, error: "NOT_A_BAY" };
  const facing = typeof fields.facingDeg === "string" ? Number(fields.facingDeg) : fields.facingDeg;
  if (typeof facing !== "number" || !Number.isInteger(facing) || facing < 0 || facing > 359) return { status: 422, error: "INVALID_VALUE" };
  if (!markerOrientationOk(facing, node.id, plan)) return { status: 422, error: "MARKER_ORIENTATION_INVALID" };
  const id = newSecret(16);
  await c.env.DB.prepare(
    "INSERT INTO marker (id, owner_session_id, node_id, facing_deg, retired, created_at) VALUES (?, ?, ?, ?, 0, ?)",
  )
    .bind(id, c.get("session").id, node.id, facing, Date.now())
    .run();
  return { id };
}

async function retireMarker(c: Context<AppEnv>, markerId: string): Promise<boolean> {
  const sessionId = c.get("session").id;
  const existing = await c.env.DB.prepare("SELECT id FROM marker WHERE id = ? AND owner_session_id = ?").bind(markerId, sessionId).first();
  if (!existing) return false;
  await c.env.DB.prepare("UPDATE marker SET retired = 1 WHERE id = ? AND owner_session_id = ?").bind(markerId, sessionId).run();
  return true;
}

type Step = { ok: true } | { ok: false; status: ApiStatus; error: string };

async function setExit(c: Context<AppEnv>, nodeId: string, available: boolean): Promise<Step> {
  const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
  const node = plan.nodes.find((n) => n.id === nodeId);
  if (!node) return { ok: false, status: 404, error: "NOT_FOUND" };
  if (node.kind !== "exit") return { ok: false, status: 422, error: "NOT_AN_EXIT" };
  await c.env.DB.prepare(
    "INSERT INTO exit_status (node_id, owner_session_id, available, changed_at) VALUES (?, ?, ?, ?) ON CONFLICT(node_id) DO UPDATE SET available = excluded.available, changed_at = excluded.changed_at",
  )
    .bind(node.id, c.get("session").id, available ? 1 : 0, Date.now())
    .run();
  return { ok: true };
}

function parseAvailable(value: unknown): boolean | null {
  if (value === true || value === 1 || value === "1" || value === "true") return true;
  if (value === false || value === 0 || value === "0" || value === "false") return false;
  return null;
}

async function recordInspection(c: Context<AppEnv>, fields: Record<string, unknown>): Promise<{ id: string } | { status: ApiStatus; error: string }> {
  const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
  const node = plan.nodes.find((n) => n.id === fields.nodeId);
  if (!node) return { status: 404, error: "NOT_FOUND" };
  if (node.kind !== "bay") return { status: 422, error: "NOT_A_BAY" };
  if (typeof fields.lighting !== "string" || !LIGHTING.has(fields.lighting)) return { status: 422, error: "INVALID_VALUE" };
  if (typeof fields.visibility !== "string" || !VISIBILITY.has(fields.visibility)) return { status: 422, error: "INVALID_VALUE" };
  const id = newSecret(16);
  await c.env.DB.prepare(
    "INSERT INTO inspection (id, owner_session_id, node_id, lighting, visibility, inspected_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(id, c.get("session").id, node.id, fields.lighting, fields.visibility, Date.now())
    .run();
  return { id };
}

// ---- Registration -------------------------------------------------------------

export function registerStaffRoutes(app: Hono<AppEnv>): void {
  // JSON API (10.2)

  app.put("/api/staff/floor", guardWrites, async (c) => {
    const body: unknown = c.get("body");
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    const outcome = await saveFloor(c.env.DB, c.get("session").id, body, plan);
    if (!outcome.ok) return apiError(c, outcome.status, outcome.error);
    const saved = await loadFloorPlan(c.env.DB, c.get("session").id);
    return c.json({ saved: true, defects: validateFloorPlan(saved) });
  });

  app.post("/api/staff/markers", guardWrites, async (c) => {
    const result = await addMarker(c, c.get("body"));
    if ("error" in result) return apiError(c, result.status, result.error);
    return c.json({ id: result.id }, 201);
  });

  app.delete("/api/staff/markers/:markerId", guardWrites, async (c) => {
    if (!(await retireMarker(c, c.req.param("markerId")))) return apiError(c, 404, "NOT_FOUND");
    return c.json({ retired: true });
  });

  app.put("/api/staff/exits/:nodeId", guardWrites, async (c) => {
    const available = parseAvailable(c.get("body").available);
    if (available === null) return apiError(c, 422, "INVALID_VALUE");
    const result = await setExit(c, c.req.param("nodeId"), available);
    if (!result.ok) return apiError(c, result.status, result.error);
    return c.json({ nodeId: c.req.param("nodeId"), available });
  });

  app.post("/api/staff/inspections", guardWrites, async (c) => {
    const result = await recordInspection(c, c.get("body"));
    if ("error" in result) return apiError(c, result.status, result.error);
    return c.json({ id: result.id }, 201);
  });

  app.get("/api/staff/inspections/summary", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    return c.json(await summaryFor(c, plan));
  });

  // HTML forms (same writes, then back to the page)

  app.get("/staff/floor", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    const defects = validateFloorPlan(plan);
    return staffPage(
      c,
      message(messages, "staff.floor.title"),
      `<h1>${escapeHtml(message(messages, "staff.floor.title"))}</h1>
${floorStatus(defects, messages)}
${planTable({ plan, markerByNode: markerByNode(plan) }, messages)}
${floorSummary(plan, messages)}
<h2>${escapeHtml(message(messages, "staff.floor.defectsTitle"))}</h2>
${defectLines(defects, messages)}
<p>${escapeHtml(message(messages, "staff.floor.apiNote"))}</p>`,
    );
  });

  app.get("/staff/tokens", async (c) => {
    return staffPage(c, message(messages, "staff.tokens.title"), tokensScreen(messages));
  });

  app.get("/staff/markers", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    const csrf = c.get("session").csrfToken;
    const rows = plan.markers
      .map((m) => {
        const node = plan.nodes.find((n) => n.id === m.nodeId);
        return markerRow(m.id, node?.bayName ?? "", m.facingDeg, m.retired, csrf, messages);
      })
      .join("");
    const add = `<form method="post" action="/staff/markers" class="stack">
${csrfFields(csrf, messages)}
<label>${escapeHtml(message(messages, "staff.markers.bay"))} <select name="nodeId">${bayOptions(bayList(plan))}</select></label>
<label>${escapeHtml(message(messages, "staff.markers.facing"))} <input name="facingDeg" type="number" min="0" max="359" step="1" required></label>
<p>${escapeHtml(message(messages, "staff.markers.facingHelp"))}</p>
<button type="submit">${escapeHtml(message(messages, "staff.markers.create"))}</button>
</form>`;
    return staffPage(
      c,
      message(messages, "staff.markers.title"),
      `<h1>${escapeHtml(message(messages, "staff.markers.title"))}</h1>
<table class="cc-markers"><thead><tr><th>${escapeHtml(message(messages, "staff.markers.col.bay"))}</th><th>${escapeHtml(message(messages, "staff.markers.col.facing"))}</th><th>${escapeHtml(message(messages, "staff.markers.col.status"))}</th><th>${escapeHtml(message(messages, "staff.markers.col.action"))}</th></tr></thead><tbody>${rows}</tbody></table>
<h2>${escapeHtml(message(messages, "staff.markers.add"))}</h2>
${add}
<p><a href="/staff/markers/print">${escapeHtml(message(messages, "staff.markers.print"))}</a></p>`,
    );
  });

  app.get("/staff/markers/print", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    // The code opens the sign page on the host that serves this print view.
    const origin = new URL(c.req.url).origin;
    const cards = plan.markers
      .filter((m) => !m.retired)
      .map((m) => {
        const resolved = resolveMarker(m.id, plan);
        if (!resolved.ok) return "";
        const location = describeLocation(resolved.value, plan);
        const range = (r: { first: string; last: string } | null) => (r ? (r.first === r.last ? r.first : `${r.first}–${r.last}`) : "");
        return `<article class="marker-card">
<h2>${escapeHtml(location.bayName ?? "")}</h2>
<p>${escapeHtml(message(messages, "marker.floor"))} ${escapeHtml(location.floorLabel)} · ${escapeHtml(message(messages, "staff.markers.printRooms"))}: ${escapeHtml(range(location.left))} / ${escapeHtml(range(location.right))}</p>
${markerQrSvg(`${origin}/m/${m.id}`)}
</article>`;
      })
      .join("");
    return staffPage(
      c,
      message(messages, "staff.markers.printTitle"),
      `<h1>${escapeHtml(message(messages, "staff.markers.printTitle"))}</h1>
<div class="print-grid">${cards}</div>`,
    );
  });

  app.post("/staff/markers", guardWrites, async (c) => {
    const result = await addMarker(c, c.get("body"));
    if ("error" in result) {
      return staffPage(c, messages["app.name"] ?? "", `<p class="error">${escapeHtml(renderError(result.error, messages))}</p>`);
    }
    return c.redirect("/staff/markers", 303);
  });

  app.post("/staff/markers/:markerId/retire", guardWrites, async (c) => {
    if (!(await retireMarker(c, c.req.param("markerId")))) return c.json({ error: "NOT_FOUND" }, 404);
    return c.redirect("/staff/markers", 303);
  });

  app.get("/staff/exits", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    const csrf = c.get("session").csrfToken;
    const cards = exitList(plan)
      .map(({ id, number }) => {
        const status = plan.exitStatuses.find((s) => s.nodeId === id);
        const available = status?.available ?? false;
        const changedAt = status ? message(messages, "staff.exits.changed", { time: printedAt(status.changedAt) }) : null;
        return exitCard(
          {
            id,
            name: message(messages, "staff.exits.name", { number: String(number) }),
            available,
            changedAt,
            toggleTo: available ? "0" : "1",
            toggleText: message(messages, available ? "staff.exits.setUnavailable" : "staff.exits.setAvailable"),
          },
          csrf,
          messages,
        );
      })
      .join("");
    return staffPage(
      c,
      message(messages, "staff.exits.title"),
      `<h1>${escapeHtml(message(messages, "staff.exits.title"))}</h1><div class="cc-exit-grid">${cards}</div>`,
    );
  });

  app.post("/staff/exits/:nodeId", guardWrites, async (c) => {
    const available = parseAvailable(c.get("body").available);
    if (available === null) return c.text("invalid", 422);
    const result = await setExit(c, c.req.param("nodeId"), available);
    if (!result.ok) return c.text(result.error, result.status);
    return c.redirect("/staff/exits", 303);
  });

  app.get("/staff/inspection", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    const csrf = c.get("session").csrfToken;
    const summary = await summaryFor(c, plan);
    const bays = bayList(plan);
    const bayName = (id: string) => bays.find((b) => b.id === id)?.bayName ?? "";
    const form = `<form method="post" action="/staff/inspections" class="stack">
${csrfFields(csrf, messages)}
<label>${escapeHtml(message(messages, "staff.inspection.bay"))} <select name="nodeId">${bayOptions(bays)}</select></label>
<label>${escapeHtml(message(messages, "staff.inspection.lighting"))} <select name="lighting">
<option value="normal">${escapeHtml(message(messages, "staff.lighting.normal"))}</option>
<option value="dimmed">${escapeHtml(message(messages, "staff.lighting.dimmed"))}</option>
</select></label>
<label>${escapeHtml(message(messages, "staff.inspection.visibility"))} <select name="visibility">
<option value="visible">${escapeHtml(message(messages, "staff.visibility.visible"))}</option>
<option value="partial">${escapeHtml(message(messages, "staff.visibility.partial"))}</option>
<option value="not_visible">${escapeHtml(message(messages, "staff.visibility.not_visible"))}</option>
</select></label>
<button type="submit">${escapeHtml(message(messages, "staff.inspection.submit"))}</button>
</form>`;
    return staffPage(
      c,
      message(messages, "staff.inspection.title"),
      `<h1>${escapeHtml(message(messages, "staff.inspection.title"))}</h1>
${form}
<h2>${escapeHtml(message(messages, "staff.inspection.summary"))}</h2>
${summaryTable(summary, bayName, messages)}`,
    );
  });

  app.post("/staff/inspections", guardWrites, async (c) => {
    const result = await recordInspection(c, c.get("body"));
    if ("error" in result) {
      return staffPage(c, messages["app.name"] ?? "", `<p class="error">${escapeHtml(renderError(result.error, messages))}</p>`);
    }
    return c.redirect("/staff/inspection", 303);
  });
}
