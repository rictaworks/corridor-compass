// Minimal typing for the qrcode-generator package (MIT), which ships without types.
declare module "qrcode-generator" {
  interface QrCode {
    addData(data: string): void;
    make(): void;
    createSvgTag(options?: { cellSize?: number; margin?: number; scalable?: boolean }): string;
  }
  export default function qrcode(typeNumber: number, errorCorrectionLevel: "L" | "M" | "Q" | "H"): QrCode;
}
