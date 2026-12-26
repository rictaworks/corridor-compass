import qrcode from "qrcode-generator";

// QR images are generated inside the Worker (instructions.md 9.2). The payload is the absolute
// URL of one marker's guest page, so a phone camera opens it directly (instructions.md 8.8).
// Nothing else may be encoded: no floor, bay, room, query string, or fragment.
const SIGN_PAGE_URL = /^https?:\/\/[A-Za-z0-9.-]{1,253}(:\d{1,5})?\/m\/[A-Za-z0-9_-]{1,64}$/;

export function markerQrSvg(signPageUrl: string): string {
  if (!SIGN_PAGE_URL.test(signPageUrl)) throw new Error("QR_PAYLOAD_INVALID");
  const code = qrcode(0, "M");
  code.addData(signPageUrl);
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
