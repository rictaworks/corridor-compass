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

describe("worker entry", () => {
  it("answers GET / with status 200 and the Demo Home page", async () => {
    const response = await app.request("/", {}, env);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type") ?? "").toContain("text/html");
    expect(await response.text()).toContain("Corridor Compass");
  });

  it("returns 404 for unknown paths", async () => {
    const response = await app.request("/does-not-exist", {}, env);
    expect(response.status).toBe(404);
  });
});
