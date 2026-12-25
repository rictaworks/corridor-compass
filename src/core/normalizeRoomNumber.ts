import type { Result } from "./types";

// 6.1 normalizeRoomNumber. Pure: same input, same output.

const MAX_LENGTH = 16;
const VALID = /^[A-Z0-9-]+$/;

// Full-width digits U+FF10..FF19, full-width Latin letters U+FF21..FF3A (A-Z) and U+FF41..FF5A (a-z).
function toHalfWidthAlnum(input: string): string {
  return input.replace(/[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code <= 0xff19) return String.fromCharCode(code - 0xff10 + 0x30);
    if (code <= 0xff3a) return String.fromCharCode(code - 0xff21 + 0x41);
    return String.fromCharCode(code - 0xff41 + 0x41);
  });
}

export function normalizeRoomNumber(input: string): Result<string> {
  // 1. Trim, 2. half-width and uppercase letters.
  let text = toHalfWidthAlnum(input.trim()).toUpperCase();

  // 3. Remove the trailing suffix (号室 or 号 or ROOM) and the leading prefix (# or NO.).
  text = text.trim();
  text = text.replace(/(号室|号|ROOM)$/, "");
  text = text.replace(/^(#|NO\.)/, "");
  text = text.trim();

  // 4. Empty after cleanup.
  if (text.length === 0) return { ok: false, error: "EMPTY_INPUT" };

  // 5. Characters outside A-Z, 0-9, hyphen, or too long.
  if (!VALID.test(text) || text.length > MAX_LENGTH) return { ok: false, error: "INVALID_FORMAT" };

  // 6-7. Leading zeros kept; return the room number.
  return { ok: true, value: text };
}
