// CSRF token check (requirements.md 10.2, 11.3). The token is per session and compared in
// constant time. An absent token or an absent session token always fails.

export function verifyCsrf(provided: string | undefined, expected: string): boolean {
  if (!expected || !provided) return false;
  if (provided.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i += 1) {
    difference |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return difference === 0;
}
