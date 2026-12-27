// HTML helpers. Every value from data or input goes through escapeHtml (instructions.md 11.3).

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ESCAPES[ch] ?? ch);
}

// Shows epoch milliseconds in Tokyo time, for example "2026-12-25 09:00 JST".
export function formatJst(epochMs: number): string {
  const jst = new Date(epochMs + 9 * 60 * 60 * 1000).toISOString();
  return `${jst.slice(0, 10)} ${jst.slice(11, 16)} JST`;
}

export type Theme = "dark" | "light";

import { consultButton, demoBanner, demoBar, demoFooter } from "./common";

// Guest pages default to dark (dim corridors); staff pages default to light (instructions 7).
export function page(title: string, body: string, options: { theme?: Theme; lang?: string } = {}): string {
  const lang = options.lang ?? "en";
  const theme = options.theme ?? "light";
  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/tokens.css">
<link rel="stylesheet" href="/app.css">
</head>
<body>
${demoBanner(lang)}
${demoBar(lang)}
<main>
${body}
</main>
${demoFooter(lang)}
${consultButton(lang)}
</body>
</html>`;
}
