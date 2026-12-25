import { describe, expect, it } from "vitest";
import app from "../../src/worker/index";

describe("worker entry", () => {
  it("answers GET / with status 200 and body ok", async () => {
    const response = await app.request("/");
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("ok");
  });

  it("returns 404 for unknown paths", async () => {
    const response = await app.request("/does-not-exist");
    expect(response.status).toBe(404);
  });
});
