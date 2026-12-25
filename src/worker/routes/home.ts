import type { Hono } from "hono";
import { guardWrites, clearSessionCookie, type AppEnv } from "../middleware";
import { endSession } from "../session";
import { loadFloorPlan } from "../planRepo";
import { message, messages } from "../i18n";
import { escapeHtml, page } from "../render/html";
import { csrfFields } from "../render/staff";
import type { FloorPlan } from "../../core/types";

// Demo Home, About, and the End demo control (instructions.md 10.1, 11.3).

const X = 120;
const TOP = 40;
const SCALE = 10; // pixels per metre along the corridor

function yPixel(yMetres: number, maxY: number): number {
  return TOP + (maxY - yMetres) * SCALE;
}

// The corridor drawn as a simple vertical plan. Each bay with a live marker is a link to that marker.
export function planSvg(plan: FloorPlan, markerByNode: ReadonlyMap<string, string>, dict: typeof messages): string {
  const maxY = Math.max(0, ...plan.nodes.map((n) => n.y));
  const height = yPixel(0, maxY) + TOP;
  const lines = plan.edges
    .map((e) => {
      const from = plan.nodes.find((n) => n.id === e.fromNodeId);
      const to = plan.nodes.find((n) => n.id === e.toNodeId);
      if (!from || !to) return "";
      return `<line x1="${X}" y1="${yPixel(from.y, maxY)}" x2="${X}" y2="${yPixel(to.y, maxY)}" stroke="#1a1a1a" stroke-width="4"/>`;
    })
    .join("");
  const shapes = plan.nodes
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((n) => {
      const cy = yPixel(n.y, maxY);
      if (n.kind === "bay") {
        const label = escapeHtml(n.bayName ?? "");
        const marker = markerByNode.get(n.id);
        const dot = `<circle cx="${X}" cy="${cy}" r="8" fill="#ffffff" stroke="#1a1a1a" stroke-width="3"/>`;
        const text = `<text x="${X + 16}" y="${cy + 5}" font-size="16" fill="#1a1a1a">${label}</text>`;
        if (!marker) return `<g>${dot}${text}</g>`;
        const title = escapeHtml(message(dict, "home.bayLink", { name: n.bayName ?? "" }));
        return `<a href="/m/${escapeHtml(marker)}" aria-label="${title}"><title>${title}</title>${dot}${text}</a>`;
      }
      if (n.kind === "elevator_hall") {
        return `<rect x="${X - 10}" y="${cy - 10}" width="20" height="20" fill="#1a1a1a"/><text x="${X + 16}" y="${cy + 5}" font-size="16" fill="#1a1a1a">${escapeHtml(message(dict, "home.elevatorHall"))}</text>`;
      }
      if (n.kind === "exit") {
        return `<rect x="${X - 8}" y="${cy - 8}" width="16" height="16" fill="#8b0000"/><text x="${X + 16}" y="${cy + 5}" font-size="16" fill="#1a1a1a">${escapeHtml(message(dict, "home.exit"))}</text>`;
      }
      return "";
    })
    .join("");
  return `<svg class="plan" viewBox="0 0 320 ${height}" role="img" aria-label="${escapeHtml(message(dict, "home.plan"))}">${lines}${shapes}</svg>`;
}

function homePage(plan: FloorPlan, csrf: string): string {
  const markerByNode = new Map<string, string>();
  for (const m of plan.markers) if (!m.retired && !markerByNode.has(m.nodeId)) markerByNode.set(m.nodeId, m.id);
  return `<h1>${escapeHtml(messages["app.name"] ?? "")}</h1>
<p>${escapeHtml(messages["app.demoNotice"] ?? "")}</p>
<p>${escapeHtml(message(messages, "home.intro"))}</p>
<h2>${escapeHtml(message(messages, "home.plan"))}</h2>
${planSvg(plan, markerByNode, messages)}
<form method="post" action="/demo/end" class="stack">
${csrfFields(csrf, messages)}
<p>${escapeHtml(message(messages, "home.endDemoHelp"))}</p>
<button type="submit">${escapeHtml(message(messages, "home.endDemo"))}</button>
</form>
<p><a href="/about">${escapeHtml(message(messages, "home.about"))}</a></p>`;
}

export function registerHomeRoutes(app: Hono<AppEnv>): void {
  app.get("/", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    c.header("Cache-Control", "no-store");
    return c.html(page(messages["app.name"] ?? "", homePage(plan, c.get("session").csrfToken)), 200);
  });

  app.get("/about", (c) => {
    const body = `<h1>${escapeHtml(message(messages, "about.title"))}</h1>
<p>${escapeHtml(message(messages, "about.purpose"))}</p>
<p class="safety">${escapeHtml(message(messages, "about.notReplacement"))}</p>
<p>${escapeHtml(message(messages, "about.fictional"))}</p>
<p>${escapeHtml(message(messages, "about.reset"))}</p>
<p><a href="/">${escapeHtml(message(messages, "about.back"))}</a></p>`;
    return c.html(page(message(messages, "about.title"), body), 200);
  });

  // End demo, as an HTML form: removes the session and all its rows, then returns to Demo Home.
  app.post("/demo/end", guardWrites, async (c) => {
    await endSession(c.env.DB, c.get("session").id);
    clearSessionCookie(c);
    return c.redirect("/", 303);
  });
}
