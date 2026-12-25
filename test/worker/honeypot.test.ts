import { describe, expect, it } from "vitest";
import { honeypotTripped } from "../../src/worker/honeypot";

describe("honeypotTripped (10.2, 11.3)", () => {
  it("is not tripped when the hidden field is absent or empty", () => {
    expect(honeypotTripped({})).toBe(false);
    expect(honeypotTripped({ website: "" })).toBe(false);
    expect(honeypotTripped({ website: undefined })).toBe(false);
  });

  it("is tripped when the hidden field has any value", () => {
    expect(honeypotTripped({ website: "http://spam.example" })).toBe(true);
    expect(honeypotTripped({ website: " " })).toBe(true);
    expect(honeypotTripped({ website: 1 })).toBe(true);
  });
});
