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

interface Started {
  cookie: string;
  sessionId: string;
  csrf: string;
}

async function startSession(): Promise<Started> {
  const response = await app.request("/api/session/csrf", {}, env);
  const pair = (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  const body = (await response.json()) as { csrfToken: string };
  return { cookie: pair, sessionId: pair.split("=")[1] ?? "", csrf: body.csrfToken };
}

describe("Demo Home (10.1)", () => {
  it("draws the sample corridor and links each bay's live marker", async () => {
    const s = await startSession();
    const response = await app.request("/", { headers: { cookie: s.cookie } }, env);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<title>Corridor Compass</title>");
    expect(html.match(/href="\/m\/[A-Za-z0-9_-]+"/g)?.length).toBe(10);
    expect(html).toContain('class="cc-plan"');
    expect(html).toContain("Bay 01");
    expect(html).toContain("fictional");
  });

  it("links only to this session's markers", async () => {
    const mine = await startSession();
    const other = await startSession();
    const otherMarker = String(db.prepare("SELECT m.id AS id FROM marker m JOIN node n ON n.id = m.node_id WHERE m.owner_session_id = ? LIMIT 1").get(other.sessionId)?.id);
    const html = await (await app.request("/", { headers: { cookie: mine.cookie } }, env)).text();
    expect(html).not.toContain(`/m/${otherMarker}`);
  });

  it("offers an End demo form that carries the CSRF token and honeypot", async () => {
    const s = await startSession();
    const html = await (await app.request("/", { headers: { cookie: s.cookie } }, env)).text();
    expect(html).toContain('action="/demo/end"');
    expect(html).toContain(`name="_csrf" value="${s.csrf}"`);
    expect(html).toContain('name="website"');
  });
});

describe("About (10.1)", () => {
  it("states the purpose, the emergency lighting limit, the daily reset, and that data is fictional", async () => {
    const response = await app.request("/about", {}, env);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("fictional");
    expect(html).toContain("03:00 JST");
    expect(html).toContain("does not replace");
    expect(html).toContain("Follow the emergency lighting and staff instructions.");
  });
});

describe("End demo (10.1, 11.3)", () => {
  it("refuses the form without the CSRF token", async () => {
    const s = await startSession();
    const response = await app.request(
      "/demo/end",
      { method: "POST", headers: { cookie: s.cookie, "content-type": "application/x-www-form-urlencoded" }, body: "website=" },
      env,
    );
    expect(response.status).toBe(403);
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM session").get()?.n)).toBe(1);
  });

  it("removes the session and its rows, clears the cookie, and returns to Demo Home", async () => {
    const s = await startSession();
    const response = await app.request(
      "/demo/end",
      {
        method: "POST",
        headers: { cookie: s.cookie, "content-type": "application/x-www-form-urlencoded" },
        body: `_csrf=${encodeURIComponent(s.csrf)}&website=`,
      },
      env,
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/");
    expect(response.headers.get("set-cookie") ?? "").toMatch(/__Host-sid=;/);
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM room").get()?.n)).toBe(0);
  });
});
