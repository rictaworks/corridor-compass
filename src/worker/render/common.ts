import { escapeHtml } from "./html";
import { message, messages as enMessages, type Messages } from "../i18n";
import ja from "../../i18n/ja.json";

// Common demo UI shared by every demo (demo-common-ui spec): banner, back link, consult button, footer.
export const DEMO_LIST_URL = "https://rictaworks.jp/#demos";
export const CONSULT_URL = "https://rictaworks.jp/";

// Japanese optional pack. It holds only the common, legal, lp, and manual keys.
export const jaMessages: Messages = ja as Messages;

export function chromeMessages(lang: string): Messages {
  return lang === "ja" ? jaMessages : enMessages;
}

function langQuery(lang: string): string {
  return lang === "ja" ? "?lang=ja" : "";
}

export function demoBanner(lang: string): string {
  return `<div class="cc-demo-banner" role="note">${escapeHtml(message(chromeMessages(lang), "common.banner"))}</div>`;
}

export function demoBar(lang: string): string {
  return `<nav class="cc-demo-bar"><a href="${DEMO_LIST_URL}">${escapeHtml(message(chromeMessages(lang), "common.backToDemos"))}</a></nav>`;
}

export function demoFooter(lang: string): string {
  const d = chromeMessages(lang);
  const q = langQuery(lang);
  return `<footer class="cc-demo-footer"><a href="/legal${q}">${escapeHtml(message(d, "common.footerLegal"))}</a><a href="/lp${q}">${escapeHtml(message(d, "common.footerLp"))}</a><a href="/manual${q}">${escapeHtml(message(d, "common.footerManual"))}</a></footer>`;
}

export function consultButton(lang: string): string {
  return `<a class="cc-consult" href="${CONSULT_URL}">${escapeHtml(message(chromeMessages(lang), "common.consult"))}</a>`;
}
