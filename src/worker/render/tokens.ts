import { escapeHtml } from "./html";
import { message, type Messages } from "../i18n";

// Palette values for the staff token reference. Keep in step with src/web/static/tokens.css.
export const PALETTE: ReadonlyArray<readonly [string, string]> = [
  ["--palette-white", "#f4fafd"],
  ["--palette-ice", "#dceef6"],
  ["--palette-ice2", "#a9d6e5"],
  ["--palette-blue", "#0e4a6b"],
  ["--palette-navy", "#082b45"],
  ["--palette-night", "#061c30"],
  ["--palette-orange", "#ff7a45"],
  ["--palette-orange-d", "#e5622e"],
];

export function tokensScreen(dict: Messages): string {
  const rows = PALETTE.map(
    ([name, hex]) =>
      `<tr><td><span class="cc-swatch" style="--swatch:${escapeHtml(hex)}"></span></td><td><code>${escapeHtml(name)}</code></td><td>${escapeHtml(hex)}</td></tr>`,
  ).join("");
  return `<h1>${escapeHtml(message(dict, "staff.tokens.title"))}</h1>
<p>${escapeHtml(message(dict, "staff.tokens.intro"))}</p>
<table class="cc-tokens"><thead><tr><th></th><th>${escapeHtml(message(dict, "staff.tokens.colToken"))}</th><th>${escapeHtml(message(dict, "staff.tokens.colValue"))}</th></tr></thead><tbody>${rows}</tbody></table>`;
}
