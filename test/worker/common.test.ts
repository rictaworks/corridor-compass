import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { app } from "../../src/worker/index";
import { createTestDatabase, type TestDatabase } from "./d1fake";

let test: TestDatabase;
let db: DatabaseSync;
let env: { DB: TestDatabase["d1"] };

beforeEach(() => {
  test = createTestDatabase();
  db = test.sqlite;
  env = { DB: test.d1 };
});

afterEach(() => {
  db.close();
});

describe("common demo UI (issue #65)", () => {
  it("shows the amber demo banner and the back link on every page", async () => {
    for (const path of ["/", "/about", "/legal"]) {
      const html = await (await app.request(path, {}, env)).text();
      expect(html).toContain('class="cc-demo-banner"');
      expect(html).toContain("This is a demo version");
      expect(html).toContain('href="https://rictaworks.jp/#demos"');
    }
  });

  it("shows the fixed consultation button on every page", async () => {
    const html = await (await app.request("/", {}, env)).text();
    expect(html).toContain('<a class="cc-consult" href="https://rictaworks.jp/">Contact us for consultation</a>');
  });

  it("links the footer to the legal, about, and how-to pages", async () => {
    const html = await (await app.request("/", {}, env)).text();
    expect(html).toContain('<a href="/legal">Terms, disclaimer, and contact</a>');
    expect(html).toContain('<a href="/lp">About this demo</a>');
    expect(html).toContain('<a href="/manual">How to use</a>');
  });

  it("serves the legal page in English by default", async () => {
    const response = await app.request("/legal", {}, env);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('lang="en"');
    expect(html).toContain("<h1>Terms, disclaimer, and contact</h1>");
    expect(html).not.toContain("info@rictaworks.jp");
  });

  it("serves the legal page in Japanese with ?lang=ja", async () => {
    const html = await (await app.request("/legal?lang=ja", {}, env)).text();
    expect(html).toContain('lang="ja"');
    expect(html).toContain("<h1>利用規約・免責事項・お問い合わせ</h1>");
    expect(html).toContain('class="cc-demo-banner"');
    expect(html).toContain("これはデモ版です");
  });

  it("serves the about and how-to pages with their headings", async () => {
    const about = await (await app.request("/lp", {}, env)).text();
    expect(about).toContain("<h1>About this demo</h1>");
    const manual = await (await app.request("/manual", {}, env)).text();
    expect(manual).toContain("<h1>How to use</h1>");
    expect(manual).toContain("End demo");
  });

  it("uses the dark theme on the legal, about, and how-to pages, as in the About mock", async () => {
    for (const path of ["/legal", "/lp", "/manual"]) {
      const html = await (await app.request(path, {}, env)).text();
      expect(html).toContain('data-theme="dark"');
    }
  });

  it("keeps the footer and back link on theme variables, not fixed light colors", async () => {
    const css = await (await import("node:fs")).promises.readFile("src/web/static/app.css", "utf8");
    const bar = css.slice(css.indexOf(".cc-demo-bar {"), css.indexOf(".cc-demo-bar {") + 400);
    expect(bar).toContain("var(--text-muted)");
    expect(bar).not.toContain("#0e4a6b");
  });

  it("shows no contact line when CONTACT_EMAIL is not set", async () => {
    const html = await (await app.request("/legal", {}, env)).text();
    expect(html).not.toContain("Contact the publisher");
  });

  it("shows the contact line from CONTACT_EMAIL when it is a valid address", async () => {
    const withContact = { DB: test.d1, CONTACT_EMAIL: "contact@example.test" };
    const html = await (await app.request("/legal", {}, withContact)).text();
    expect(html).toContain("Contact the publisher at contact@example.test.");
    const ja = await (await app.request("/legal?lang=ja", {}, withContact)).text();
    expect(ja).toContain("お問い合わせは発行元 contact@example.test までご連絡ください。");
  });

  it("does not show a CONTACT_EMAIL that is not an email address", async () => {
    const bad = { DB: test.d1, CONTACT_EMAIL: "not an address" };
    const html = await (await app.request("/legal", {}, bad)).text();
    expect(html).not.toContain("Contact the publisher");
  });

  it("keeps the contact address out of the repository source and docs", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        return statSync(full).isDirectory() ? walk(full) : [full];
      });
    const files = [...walk("src"), ...walk("app-ui"), "README.md", "CLAUDE.md"];
    for (const f of files) expect(readFileSync(f, "utf8")).not.toContain("info@rictaworks.jp");
  });
});
