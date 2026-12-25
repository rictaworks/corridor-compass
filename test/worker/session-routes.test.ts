import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import type { D1Database } from "@cloudflare/workers-types";
import { app } from "../../src/worker/index";
import { createTestDatabase, type TestDatabase } from "./d1fake";

let test: TestDatabase;
let db: DatabaseSync;
let env: { DB: D1Database };

beforeEach(() => {
  test = createTestDatabase();
  db = test.sqlite;
  env = { DB: test.d1 };
});

afterEach(() => {
  db.close();
});

function cookieFrom(response: Response): string {
  const raw = response.headers.get("set-cookie") ?? "";
  return raw.split(";")[0] ?? "";
}

async function startSession(): Promise<{ cookie: string; csrf: string }> {
  const first = await app.request("/api/session/csrf", {}, env);
  const body = (await first.json()) as { csrfToken: string };
  return { cookie: cookieFrom(first), csrf: body.csrfToken };
}

describe("session cookie (11.3)", () => {
  it("sets a __Host- cookie with HttpOnly, Secure, SameSite=Lax, and Path=/", async () => {
    const response = await app.request("/", {}, env);
    const raw = response.headers.get("set-cookie") ?? "";
    expect(raw.startsWith("__Host-sid=")).toBe(true);
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/Secure/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    expect(raw).toMatch(/Path=\//);
    expect(raw).not.toMatch(/Domain=/i);
  });

  it("does not put the session ID in the body or the URL", async () => {
    const response = await app.request("/api/session/csrf", {}, env);
    const cookie = cookieFrom(response);
    const sessionId = cookie.split("=")[1] ?? "";
    expect(sessionId.length).toBeGreaterThanOrEqual(43);
    expect(await response.text()).not.toContain(sessionId);
  });
});

describe("state-changing requests (10.2, 11.3)", () => {
  it("rejects a POST without a CSRF token", async () => {
    const { cookie } = await startSession();
    const response = await app.request(
      "/api/session/end",
      { method: "POST", headers: { cookie, "content-type": "application/json" }, body: "{}" },
      env,
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "CSRF_FAILED" });
  });

  it("rejects a POST whose honeypot field is filled in, even with a valid token", async () => {
    const { cookie, csrf } = await startSession();
    const response = await app.request(
      "/api/session/end",
      {
        method: "POST",
        headers: { cookie, "x-csrf-token": csrf, "content-type": "application/json" },
        body: JSON.stringify({ website: "spam" }),
      },
      env,
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "REJECTED" });
  });

  it("ends the demo with a valid token and an empty honeypot, and removes the session rows", async () => {
    const { cookie, csrf } = await startSession();
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM room").get()?.n)).toBe(20);
    const response = await app.request(
      "/api/session/end",
      {
        method: "POST",
        headers: { cookie, "x-csrf-token": csrf, "content-type": "application/json" },
        body: JSON.stringify({ website: "" }),
      },
      env,
    );
    expect(response.status).toBe(200);
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM room").get()?.n)).toBe(0);
    expect(Number(db.prepare("SELECT COUNT(*) AS n FROM session").get()?.n)).toBe(0);
  });

  it("issues a new session when the old cookie points at nothing", async () => {
    const response = await app.request("/api/session/csrf", { headers: { cookie: "__Host-sid=unknown" } }, env);
    expect(response.status).toBe(200);
    expect(cookieFrom(response)).not.toBe("__Host-sid=unknown");
  });
});
