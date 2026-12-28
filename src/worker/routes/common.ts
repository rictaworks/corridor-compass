import type { Hono } from "hono";
import type { AppEnv } from "../middleware";
import { message } from "../i18n";
import { chromeMessages } from "../render/common";
import { escapeHtml, page } from "../render/html";

// Static pages from the demo-common-ui spec: terms and contact, about, and how-to.
// ?lang=ja selects the Japanese pack; any other value shows English.
const PAGES = {
  legal: { title: "legal.title", paragraphs: ["legal.p1", "legal.p2", "legal.p3", "legal.p4"] },
  lp: { title: "lp.title", paragraphs: ["lp.p1", "lp.p2", "lp.p3"] },
  manual: { title: "manual.title", paragraphs: ["manual.step1", "manual.step2", "manual.step3", "manual.step4"] },
} as const;

// Shows the configured contact address, or "" when it is missing or not an email address.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function contactEmail(value: string | undefined): string {
  if (value === undefined || value.length > 254 || !EMAIL_SHAPE.test(value)) return "";
  return value;
}

export function registerCommonRoutes(app: Hono<AppEnv>): void {
  for (const [path, spec] of Object.entries(PAGES)) {
    app.get(`/${path}`, (c) => {
      const lang = c.req.query("lang") === "ja" ? "ja" : "en";
      const d = chromeMessages(lang);
      const params = { email: contactEmail(c.env.CONTACT_EMAIL) };
      const keys = spec.paragraphs.filter((key) => key !== "legal.p4" || params.email !== "");
      const items = keys.map((key) => `<p>${escapeHtml(message(d, key, params))}</p>`).join("");
      const title = message(d, spec.title);
      const body = `<article class="cc-doc"><h1>${escapeHtml(title)}</h1>${items}</article>`;
      return c.html(page(title, body, { theme: "dark", lang }), 200);
    });
  }
}
