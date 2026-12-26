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
    | { readonly ok: false; readonly text: string };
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
