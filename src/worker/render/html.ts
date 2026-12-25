// HTML helpers. Every value from data or input goes through escapeHtml (requirements.md 11.3).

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

export function page(title: string, body: string, lang = "en"): string {
  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/app.css">
</head>
<body>
<main>
${body}
</main>
</body>
</html>`;
}
