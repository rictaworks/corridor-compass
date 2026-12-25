// Honeypot (requirements.md 9.2, 10.2). Every state-changing form carries a hidden field that
// people never fill in. Any value in it means the request came from a bot.

export const HONEYPOT_FIELD = "website";

export function honeypotTripped(body: Readonly<Record<string, unknown>>): boolean {
  const value = body[HONEYPOT_FIELD];
  return value !== undefined && value !== null && value !== "";
}
