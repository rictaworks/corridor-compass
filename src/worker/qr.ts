import qrcode from "qrcode-generator";

// QR images are generated inside the Worker (requirements.md 9.2). The payload is the marker ID
// only (requirements.md 8.8): nothing else may be encoded, so the code cannot reveal floor or room.
const MARKER_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function markerQrSvg(markerId: string): string {
  if (!MARKER_ID.test(markerId)) throw new Error("QR_PAYLOAD_INVALID");
  const code = qrcode(0, "M");
  code.addData(markerId);
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
