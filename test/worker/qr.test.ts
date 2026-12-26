import { describe, expect, it } from "vitest";
import { markerQrSvg } from "../../src/worker/qr";

const URL_TO_SIGN = "https://sign.example.test/m/AbC_123-xyz";

describe("markerQrSvg (instructions.md 9.2, 8.8: the code holds the sign page URL)", () => {
  it("returns an SVG image generated inside the Worker", () => {
    const svg = markerQrSvg(URL_TO_SIGN);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("viewBox");
    expect(svg).toContain("<path");
  });

  it("is deterministic for the same URL", () => {
    expect(markerQrSvg(URL_TO_SIGN)).toBe(markerQrSvg(URL_TO_SIGN));
    expect(markerQrSvg(URL_TO_SIGN)).not.toBe(markerQrSvg("https://sign.example.test/m/AbC_123-xyz2"));
  });

  it("accepts a local http address for development", () => {
    expect(markerQrSvg("http://127.0.0.1:8787/m/abc")).toContain("<svg");
  });

  it("refuses a bare marker ID: the code must open the page", () => {
    expect(() => markerQrSvg("AbC_123-xyz")).toThrow("QR_PAYLOAD_INVALID");
  });

  it("refuses anything that is not exactly a sign page URL", () => {
    expect(() => markerQrSvg("")).toThrow("QR_PAYLOAD_INVALID");
    expect(() => markerQrSvg("https://sign.example.test/staff/markers")).toThrow("QR_PAYLOAD_INVALID");
    expect(() => markerQrSvg("https://sign.example.test/m/abc?room=203")).toThrow("QR_PAYLOAD_INVALID");
    expect(() => markerQrSvg("https://sign.example.test/m/abc#2F")).toThrow("QR_PAYLOAD_INVALID");
    expect(() => markerQrSvg("https://sign.example.test/m/abc/route")).toThrow("QR_PAYLOAD_INVALID");
    expect(() => markerQrSvg("ftp://sign.example.test/m/abc")).toThrow("QR_PAYLOAD_INVALID");
    expect(() => markerQrSvg(`https://sign.example.test/m/${"x".repeat(65)}`)).toThrow("QR_PAYLOAD_INVALID");
  });
});
