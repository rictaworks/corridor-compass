import { message, type Messages } from "../i18n";
import { escapeHtml, formatJst } from "./html";

// Guest screen markup, ported from app-ui/marker.html. Data comes from the Domain Core results;
// all words come from the message file.

export interface MarkerView {
  readonly markerId: string;
  readonly floorLabel: string;
  readonly bayName: string;
  readonly leftText: string;
  readonly rightText: string;
  readonly landmarks: readonly string[];
  readonly exit:
    | { readonly ok: true; readonly lines: readonly string[]; readonly meters: number; readonly changedAt: number }
    | { readonly ok: false; readonly text: string; readonly title?: string };
}

export function markerScreen(view: MarkerView, dict: Messages): string {
  const t = (key: string, params: Record<string, string> = {}) => escapeHtml(message(dict, key, params));
  const landmarks = view.landmarks.length
    ? `<ul class="cc-landmarks" aria-label="${t("marker.landmarks")}">${view.landmarks.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>`
    : "";
  const exit = view.exit.ok
    ? `<section class="cc-exit" aria-label="${t("marker.exit.title")}">
  <div class="cc-exit-title">${t("marker.exit.title")}</div>
  <div class="cc-exit-head"><h2>${t("marker.exit.name", { number: "1" })}</h2><span class="cc-meters">${t("marker.exit.about", { meters: String(view.exit.meters) })}</span></div>
  <ol class="cc-steps">${view.exit.lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol>
  <p class="cc-safety">${t("safety.notice")}</p>
  <p class="cc-changed">${view.exit.changedAt === 0 ? t("part.LAST_CHANGED.never") : t("marker.exit.changedAt", { time: formatJst(view.exit.changedAt) })}</p>
</section>`
    : `<section class="cc-exit" aria-label="${t("marker.exit.title")}">
  <div class="cc-exit-title">${t("marker.exit.title")}</div>
  ${view.exit.title ? `<h2 class="cc-state-title">${escapeHtml(view.exit.title)}</h2>` : ""}
  <p>${escapeHtml(view.exit.text)}</p>
  <p class="cc-safety">${t("safety.notice")}</p>
</section>`;
  return `<div class="cc-shell">
<header class="cc-header">
  <a class="cc-brand" href="/">${t("app.name")}</a>
  <a href="/about">${t("home.about")}</a>
</header>
<section class="cc-here" aria-label="${t("marker.title")}">
  <div class="cc-eyebrow">${t("marker.eyebrow", { floor: view.floorLabel })}</div>
  <h1 class="cc-bay">${escapeHtml(view.bayName)}</h1>
  <div class="cc-sides">
    <div class="cc-side"><div class="cc-side-label">${t("marker.leftOfSign")}</div><div class="cc-side-value">${escapeHtml(view.leftText)}</div></div>
    <div class="cc-side"><div class="cc-side-label">${t("marker.rightOfSign")}</div><div class="cc-side-value">${escapeHtml(view.rightText)}</div></div>
  </div>
  ${landmarks}
</section>
<form class="cc-find" method="post" action="/m/${escapeHtml(view.markerId)}/route">
  <label class="cc-find-label" for="roomNumber">${t("marker.findHeading")}</label>
  <div class="cc-find-row">
    <input id="roomNumber" name="roomNumber" type="text" inputmode="numeric" autocomplete="off" maxlength="16" required placeholder="${t("marker.roomForm.placeholder")}">
    <button class="cc-go" type="submit">${t("marker.roomForm.submit")}</button>
  </div>
</form>
<a class="cc-row-link" href="/m/${escapeHtml(view.markerId)}/route">${t("marker.routeLink")}</a>
${exit}
<footer class="cc-footer">${t("marker.footer")}</footer>
</div>`;
}

// Route screen, ported from app-ui/route.html. The first step is shown large; the rest are numbered.
export interface RouteView {
  readonly markerId: string;
  readonly floorLabel: string;
  readonly room: string;
  readonly firstStep: string;
  readonly steps: readonly string[];
  readonly meters: number;
  readonly bays: number;
  readonly exit: MarkerView["exit"];
}

export function routeScreen(view: RouteView, dict: Messages): string {
  const t = (key: string, params: Record<string, string> = {}) => escapeHtml(message(dict, key, params));
  const bayText = view.bays === 1 ? t("route.bays.one") : t("route.bays.many", { bays: String(view.bays) });
  const steps = view.steps
    .map((line, i) => `<li><span class="cc-num">${i + 1}</span><div class="cc-step-text">${escapeHtml(line)}</div></li>`)
    .join("");
  const exit = view.exit.ok
    ? `<section class="cc-exit cc-exit-small" aria-label="${t("marker.exit.title")}">
  <div class="cc-exit-head"><span class="cc-exit-title">${t("marker.exit.title")}</span><span class="cc-meters">${t("marker.exit.about", { meters: String(view.exit.meters) })}</span></div>
  <p class="cc-safety">${t("safety.notice")}</p>
</section>`
    : `<section class="cc-exit cc-exit-small" aria-label="${t("marker.exit.title")}">${view.exit.title ? `<h2 class="cc-state-title">${escapeHtml(view.exit.title)}</h2>` : ""}<p>${escapeHtml(view.exit.text)}</p><p class="cc-safety">${t("safety.notice")}</p></section>`;
  return `<div class="cc-shell">
<header class="cc-header">
  <a class="cc-back" href="/m/${escapeHtml(view.markerId)}">${t("route.back")}</a>
  <span class="cc-floor">${t("route.floor", { floor: view.floorLabel })}</span>
</header>
<section class="cc-dest" aria-label="${t("route.wayTo")}">
  <div>
    <div class="cc-dest-label">${t("route.wayTo")}</div>
    <div class="cc-dest-room">${escapeHtml(view.room)}</div>
  </div>
  <div class="cc-dest-meta">
    <div class="cc-dest-meters">${t("route.destMeters", { meters: String(view.meters) })}</div>
    <div class="cc-dest-bays">${bayText}</div>
  </div>
</section>
<section class="cc-first" aria-label="${t("route.firstStep")}">
  <div class="cc-first-kicker">${t("route.firstFace")}</div>
  <h1 class="cc-first-main">${escapeHtml(view.firstStep)}</h1>
</section>
<ol class="cc-route-steps" aria-label="${t("route.steps")}">${steps}</ol>
<div class="cc-route-actions">
  <a class="cc-action" href="/m/${escapeHtml(view.markerId)}">${t("route.anotherRoom")}</a>
  <a class="cc-action" href="/m/${escapeHtml(view.markerId)}/route">${t("route.elevatorButton")}</a>
</div>
${exit}
</div>`;
}

// Error and state screen (ported from app-ui/states.html). Shows one message and a way back.
export function stateScreen(markerId: string, text: string, dict: Messages, safety = true, retryHref?: string, titleKey?: string): string {
  const t = (key: string) => escapeHtml(message(dict, key));
  const retry = retryHref ? `\n  <a class="cc-action" href="${escapeHtml(retryHref)}">${t("route.anotherRoom")}</a>` : "";
  return `<div class="cc-shell">
<header class="cc-header">
  <a class="cc-back" href="/m/${escapeHtml(markerId)}">${t("route.back")}</a>
  <a href="/about">${t("home.about")}</a>
</header>
<section class="cc-state" aria-live="polite">
  ${titleKey ? `<h2 class="cc-state-title">${t(titleKey)}</h2>` : ""}
  <p class="cc-state-text">${escapeHtml(text)}</p>${retry}
  ${safety ? `<p class="cc-safety">${t("safety.notice")}</p>` : ""}
</section>
</div>`;
}

// Room lookup form without a result, used by the route page before a room is entered.
export function routeFormScreen(markerId: string, elevatorSteps: readonly string[], dict: Messages): string {
  const t = (key: string) => escapeHtml(message(dict, key));
  const steps = elevatorSteps.map((line, i) => `<li><span class="cc-num">${i + 1}</span><div class="cc-step-text">${escapeHtml(line)}</div></li>`).join("");
  return `<div class="cc-shell">
<header class="cc-header">
  <a class="cc-back" href="/m/${escapeHtml(markerId)}">${t("route.back")}</a>
  <a href="/about">${t("home.about")}</a>
</header>
<h1 class="cc-page-title">${t("route.room.title")}</h1>
<form class="cc-find" method="post" action="/m/${escapeHtml(markerId)}/route">
  <label class="cc-find-label" for="roomNumber">${t("marker.findHeading")}</label>
  <div class="cc-find-row">
    <input id="roomNumber" name="roomNumber" type="text" inputmode="numeric" autocomplete="off" maxlength="16" required placeholder="${t("marker.roomForm.placeholder")}">
    <button class="cc-go" type="submit">${t("marker.roomForm.submit")}</button>
  </div>
</form>
<h2 class="cc-section-title">${t("route.elevator.title")}</h2>
<ol class="cc-route-steps">${steps}</ol>
</div>`;
}
