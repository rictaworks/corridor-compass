import type { FloorPlan } from "../../core/types";
import { message, type Messages } from "../i18n";
import { escapeHtml } from "./html";
import { csrfFields } from "./staff";

// Demo Home and About, ported from app-ui/index.html and app-ui/about.html.
// The plan is an HTML table built from the session's data, so every room and landmark shown is real.

interface PlanRowInput {
  readonly plan: FloorPlan;
  readonly markerByNode: ReadonlyMap<string, string>;
}

function roomsOn(plan: FloorPlan, nodeId: string, side: "left" | "right"): string {
  return plan.rooms
    .filter((r) => r.nodeId === nodeId && r.side === side)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => escapeHtml(r.roomNumber))
    .join(", ");
}

export function planTable({ plan, markerByNode }: PlanRowInput, dict: Messages): string {
  const t = (key: string, params: Record<string, string> = {}) => escapeHtml(message(dict, key, params));
  const floor = plan.floors[0]?.label ?? "";
  let exitNumber = 0;
  const rows = plan.nodes
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((node) => {
      if (node.kind === "exit") {
        exitNumber += 1;
        return `<div class="cc-row cc-row-end"><span class="cc-room"></span><span class="cc-node cc-node-exit">${t("marker.exit.name", { number: String(exitNumber) })}</span><span class="cc-room"></span></div>`;
      }
      if (node.kind === "elevator_hall") {
        return `<div class="cc-row cc-row-end"><span class="cc-room"></span><span class="cc-node">${t("home.elevatorHall")}</span><span class="cc-room"></span></div>`;
      }
      if (node.kind !== "bay") return "";
      const name = escapeHtml(node.bayName ?? "");
      const landmarks = plan.landmarks
        .filter((l) => l.nodeId === node.id)
        .map((l) => `<span class="cc-landmark">${escapeHtml(l.name)}</span>`)
        .join("");
      const marker = markerByNode.get(node.id);
      const sign = marker
        ? `<a class="cc-sign" href="/m/${escapeHtml(marker)}" aria-label="${t("home.bayLink", { name: node.bayName ?? "" })}"><span class="cc-sign-name">${name}</span>${landmarks}</a>`
        : `<span class="cc-sign cc-sign-off"><span class="cc-sign-name">${name}</span>${landmarks}</span>`;
      return `<div class="cc-row"><span class="cc-room">${roomsOn(plan, node.id, "left")}</span>${sign}<span class="cc-room">${roomsOn(plan, node.id, "right")}</span></div>`;
    })
    .join("");
  return `<section class="cc-plan" aria-label="${t("home.plan", { floor })}">
  <div class="cc-plan-head"><span>${t("home.floor", { floor })}</span></div>
  ${rows}
</section>`;
}

export function homeScreen(input: PlanRowInput & { readonly csrf: string }, dict: Messages): string {
  const t = (key: string) => escapeHtml(message(dict, key));
  return `<div class="cc-shell">
<header class="cc-header">
  <a class="cc-brand" href="/">${t("app.name")}</a>
  <span class="cc-tag">${t("home.demoTag")}</span>
</header>
<section class="cc-intro">
  <h1 class="cc-page-title">${t("home.tryHeading")}</h1>
  <p class="cc-lead">${t("home.intro")}</p>
</section>
${planTable(input, dict)}
<nav class="cc-home-links">
  <a href="/staff/floor">${t("home.staffTools")}</a>
  <a href="/about">${t("home.about")}</a>
</nav>
<form class="cc-end" method="post" action="/demo/end">
  ${csrfFields(input.csrf, dict)}
  <p class="cc-end-help">${t("home.endDemoHelp")}</p>
  <button class="cc-end-button" type="submit">${t("home.endDemo")}</button>
</form>
<footer class="cc-footer">${t("home.footer")}</footer>
</div>`;
}

export function aboutScreen(csrf: string, dict: Messages): string {
  const t = (key: string) => escapeHtml(message(dict, key));
  const items = [
    ["about.roomTitle", "about.roomBody"],
    ["about.dataTitle", "about.dataBody"],
    ["about.resetTitle", "about.resetBody"],
    ["about.appTitle", "about.appBody"],
  ] as const;
  return `<div class="cc-shell">
<header class="cc-header">
  <a class="cc-back" href="/">${t("about.demoHome")}</a>
  <span class="cc-brand">${t("app.name")}</span>
</header>
<section class="cc-intro">
  <h1 class="cc-page-title">${t("about.heading")}</h1>
  <p class="cc-lead">${t("about.purpose")}</p>
</section>
<section class="cc-important" aria-label="${t("about.notReplacementTitle")}">
  <div>
    <h2>${t("about.notReplacementTitle")}</h2>
    <p>${t("about.notReplacement")}</p>
  </div>
</section>
<ul class="cc-info">
  ${items.map(([title, body]) => `<li><span class="cc-info-title">${t(title)}</span><span class="cc-info-body">${t(body)}</span></li>`).join("")}
</ul>
<footer class="cc-footer">
  <form class="cc-end" method="post" action="/demo/end">
    ${csrfFields(csrf, dict)}
    <button class="cc-end-button" type="submit">${t("about.endDemo")}</button>
  </form>
  <p>${t("about.footer")}</p>
</footer>
</div>`;
}
