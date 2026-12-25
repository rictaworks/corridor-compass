import { describe, expect, it } from "vitest";
import { verifyCsrf } from "../../src/worker/csrf";

describe("verifyCsrf (11.3, 10.2)", () => {
  it("accepts the token that belongs to the session", () => {
    expect(verifyCsrf("abc-123_xyz", "abc-123_xyz")).toBe(true);
  });

  it("rejects a missing, empty, or different token", () => {
    expect(verifyCsrf(undefined, "abc")).toBe(false);
    expect(verifyCsrf("", "abc")).toBe(false);
    expect(verifyCsrf("abd", "abc")).toBe(false);
    expect(verifyCsrf("abcd", "abc")).toBe(false);
  });

  it("rejects everything when the session has no token", () => {
    expect(verifyCsrf("", "")).toBe(false);
    expect(verifyCsrf("x", "")).toBe(false);
  });
});
