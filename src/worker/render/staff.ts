import type { Defect } from "../../core/validateFloorPlan";
import type { InspectionSummary } from "../../core/summarizeInspections";
import type { FloorPlan } from "../../core/types";
import { message, type Messages } from "../i18n";
import { escapeHtml, formatJst } from "./html";

// HTML builders for the staff screens. Values are escaped; forms carry the CSRF token and the honeypot.

export function csrfFields(csrfToken: string, dict: Messages): string {
  return `<input type="hidden" name="_csrf" value="${escapeHtml(csrfToken)}">
<p class="hp" aria-hidden="true"><label>${escapeHtml(message(dict, "staff.honeypot.label"))} <input name="website" tabindex="-1" autocomplete="off"></label></p>`;
}

// Staff header: brand plus the four staff pages. The current page carries aria-current="page".
export function nav(dict: Messages, currentPath: string): string {
  const links = [
    ["/staff/floor", "staff.nav.floor"],
    ["/staff/markers", "staff.nav.markers"],
    ["/staff/exits", "staff.nav.exits"],
    ["/staff/inspection", "staff.nav.inspection"],
  ] as const;
  const items = links.map(([href, key]) => {
    const current = href === currentPath ? ` aria-current="page"` : "";
    return `<a href="${href}"${current}>${escapeHtml(message(dict, key))}</a>`;
  });
  return `<header class="cc-staff-header"><a class="cc-brand" href="/">${escapeHtml(message(dict, "app.name"))}</a><nav class="cc-staff-nav">${items.join("")}</nav></header>`;
}

// One exit card: name, a status word (never colour alone), the change time, and the toggle form.
export function exitCard(
  view: { id: string; name: string; available: boolean; changedAt: string | null; toggleTo: "0" | "1"; toggleText: string },
  csrf: string,
  dict: Messages,
): string {
  const tone = view.available ? "cc-status--ok" : "cc-status--danger";
  const label = message(dict, view.available ? "staff.exits.available" : "staff.exits.unavailable");
  const changed = view.changedAt ? `<p class="cc-exit-changed">${escapeHtml(view.changedAt)}</p>` : "";
  return `<section class="cc-exit-card"><div class="cc-exit-head"><h2 class="cc-exit-name">${escapeHtml(view.name)}</h2><span class="cc-status ${tone}">${escapeHtml(label)}</span></div>${changed}<form method="post" action="/staff/exits/${escapeHtml(view.id)}" class="inline">${csrfFields(csrf, dict)}<input type="hidden" name="available" value="${view.toggleTo}"><button type="submit">${escapeHtml(view.toggleText)}</button></form></section>`;
}

// Floor status: a word and a tone, never colour alone. Defects are listed under the word.
export function floorStatus(defects: readonly Defect[], dict: Messages): string {
  if (defects.length === 0) {
    return `<section class="cc-floor-status cc-floor-status--ok"><p><span class="cc-status cc-status--ok">${escapeHtml(message(dict, "staff.floor.noDefects"))}</span></p></section>`;
  }
  const items = defects.map((d) => `<li>${escapeHtml(message(dict, `defect.${d.code}`, { subject: d.subjectId }))}</li>`).join("");
  return `<section class="cc-floor-status cc-floor-status--attention"><p><span class="cc-status cc-status--danger">${escapeHtml(message(dict, "staff.floor.actionNeeded"))}</span></p><ul class="defects">${items}</ul></section>`;
}

export function defectLines(defects: readonly Defect[], dict: Messages): string {
  if (defects.length === 0) return `<p>${escapeHtml(message(dict, "staff.floor.noDefects"))}</p>`;
  const items = defects.map((d) => `<li>${escapeHtml(message(dict, `defect.${d.code}`, { subject: d.subjectId }))}</li>`);
  return `<ul class="defects">${items.join("")}</ul>`;
}

export function floorSummary(plan: FloorPlan, dict: Messages): string {
  return `<dl class="counts">
<dt>${escapeHtml(message(dict, "staff.floor.nodes"))}</dt><dd>${plan.nodes.length}</dd>
<dt>${escapeHtml(message(dict, "staff.floor.edges"))}</dt><dd>${plan.edges.length}</dd>
<dt>${escapeHtml(message(dict, "staff.floor.rooms"))}</dt><dd>${plan.rooms.length}</dd>
</dl>`;
}

export function markerRow(
  id: string,
  bayName: string,
  facingDeg: number,
  retired: boolean,
  csrf: string,
  dict: Messages,
): string {
  const status = retired ? message(dict, "staff.markers.status.retired") : message(dict, "staff.markers.status.live");
  const action = retired
    ? ""
    : `<form method="post" action="/staff/markers/${escapeHtml(id)}/retire" class="inline">${csrfFields(csrf, dict)}<button type="submit">${escapeHtml(message(dict, "staff.markers.retire"))}</button></form>`;
  const tone = retired ? "cc-status--muted" : "cc-status--ok";
  return `<tr><td>${escapeHtml(bayName)}</td><td>${facingDeg}</td><td><span class="cc-status ${tone}">${escapeHtml(status)}</span></td><td>${action}</td></tr>`;
}

export function bayOptions(bays: ReadonlyArray<{ id: string; bayName: string }>): string {
  return bays.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.bayName)}</option>`).join("");
}

// Each category has a tone and a word; the word is always shown.
function categoryTone(category: string): string {
  if (category === "ACTION_REQUIRED") return "cc-status--danger";
  if (category === "CHECK_NEEDED") return "cc-status--warn";
  if (category === "OK") return "cc-status--ok";
  return "cc-status--muted";
}

export function summaryTable(rows: readonly InspectionSummary[], bayName: (id: string) => string, dict: Messages): string {
  if (rows.length === 0) return `<p>${escapeHtml(message(dict, "staff.inspection.none"))}</p>`;
  const body = rows
    .map((r) => `<tr><td>${escapeHtml(bayName(r.nodeId))}</td><td><span class="cc-status ${categoryTone(r.category)}">${escapeHtml(message(dict, `staff.category.${r.category}`))}</span></td></tr>`)
    .join("");
  return `<table class="cc-inspection-summary"><thead><tr><th>${escapeHtml(message(dict, "staff.inspection.bay"))}</th><th>${escapeHtml(message(dict, "staff.inspection.result"))}</th></tr></thead><tbody>${body}</tbody></table>`;
}

export function printedAt(epochMs: number): string {
  return formatJst(epochMs);
}
