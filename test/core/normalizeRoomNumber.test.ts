import { describe, expect, it } from "vitest";
import { normalizeRoomNumber } from "../../src/core/normalizeRoomNumber";

describe("normalizeRoomNumber (6.1)", () => {
  it("returns a plain number unchanged", () => {
    expect(normalizeRoomNumber("205")).toEqual({ ok: true, value: "205" });
  });

  it("trims surrounding whitespace", () => {
    expect(normalizeRoomNumber("  205  ")).toEqual({ ok: true, value: "205" });
  });

  it("converts full-width digits and letters to half-width, letters uppercase", () => {
    expect(normalizeRoomNumber("２０５")).toEqual({ ok: true, value: "205" });
    expect(normalizeRoomNumber("ａｂ１２")).toEqual({ ok: true, value: "AB12" });
  });

  it("removes trailing 号室 and 号 and a leading #", () => {
    expect(normalizeRoomNumber("205号室")).toEqual({ ok: true, value: "205" });
    expect(normalizeRoomNumber("205号")).toEqual({ ok: true, value: "205" });
    expect(normalizeRoomNumber("#205")).toEqual({ ok: true, value: "205" });
  });

  it("removes room, Room, and No. case-insensitively", () => {
    expect(normalizeRoomNumber("205 room")).toEqual({ ok: true, value: "205" });
    expect(normalizeRoomNumber("205 Room")).toEqual({ ok: true, value: "205" });
    expect(normalizeRoomNumber("No.205")).toEqual({ ok: true, value: "205" });
  });

  it("keeps leading zeros", () => {
    expect(normalizeRoomNumber("0205")).toEqual({ ok: true, value: "0205" });
    expect(normalizeRoomNumber("0205")).not.toEqual(normalizeRoomNumber("205"));
  });

  it("allows hyphens and letters", () => {
    expect(normalizeRoomNumber("A-12")).toEqual({ ok: true, value: "A-12" });
  });

  it("returns EMPTY_INPUT for empty or suffix-only input", () => {
    expect(normalizeRoomNumber("")).toEqual({ ok: false, error: "EMPTY_INPUT" });
    expect(normalizeRoomNumber("   ")).toEqual({ ok: false, error: "EMPTY_INPUT" });
    expect(normalizeRoomNumber("号室")).toEqual({ ok: false, error: "EMPTY_INPUT" });
  });

  it("returns INVALID_FORMAT for characters outside A-Z, 0-9, hyphen", () => {
    expect(normalizeRoomNumber("20 5")).toEqual({ ok: false, error: "INVALID_FORMAT" });
    expect(normalizeRoomNumber("20$5")).toEqual({ ok: false, error: "INVALID_FORMAT" });
    expect(normalizeRoomNumber("205号室室")).toEqual({ ok: false, error: "INVALID_FORMAT" });
  });

  it("returns INVALID_FORMAT for more than 16 characters", () => {
    expect(normalizeRoomNumber("A".repeat(16))).toEqual({ ok: true, value: "A".repeat(16) });
    expect(normalizeRoomNumber("A".repeat(17))).toEqual({ ok: false, error: "INVALID_FORMAT" });
  });
});
