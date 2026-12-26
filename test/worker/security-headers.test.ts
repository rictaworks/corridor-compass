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

describe("security headers", () => {
  it("sends HSTS on a page response", async () => {
    const response = await app.request("/", {}, env);
    expect(response.headers.get("strict-transport-security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
  });

  it("sends a CSP that blocks framing and inline scripts", async () => {
    const response = await app.request("/", {}, env);
    const csp = response.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("sends nosniff, DENY framing, and a referrer policy", async () => {
    const response = await app.request("/", {}, env);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });

  it("sends the same headers on a 404 response", async () => {
    const response = await app.request("/does-not-exist", {}, env);
    expect(response.status).toBe(404);
    expect(response.headers.get("strict-transport-security")).not.toBeNull();
    expect(response.headers.get("content-security-policy")).not.toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("sends the headers on a rejected write as well", async () => {
    const response = await app.request("/api/session/end", { method: "POST" }, env);
    expect(response.status).toBe(403);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });
});
