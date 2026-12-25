import { describe, expect, it } from "vitest";
import { markerQrSvg } from "../../src/worker/qr";

describe("markerQrSvg (instructions.md 9.2, 8.8, 11.x marker QR)", () => {
  it("returns an SVG image generated inside the Worker", () => {
    const svg = markerQrSvg("AbC_123-xyz");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("viewBox");
    expect(svg).toContain("<path");
  });

  it("is deterministic for the same marker ID", () => {
    expect(markerQrSvg("abc")).toBe(markerQrSvg("abc"));
    expect(markerQrSvg("abc")).not.toBe(markerQrSvg("abd"));
  });

  it("refuses anything other than a marker ID (no floor or room data may enter the code)", () => {
    expect(() => markerQrSvg("")).toThrow();
    expect(() => markerQrSvg("2F/205")).toThrow();
    expect(() => markerQrSvg("https://example.test/m/abc")).toThrow();
    expect(() => markerQrSvg("x".repeat(200))).toThrow();
  });
});
