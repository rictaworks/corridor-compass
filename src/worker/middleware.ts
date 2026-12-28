import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { D1Database } from "@cloudflare/workers-types";
import { verifyCsrf } from "./csrf";
import { honeypotTripped } from "./honeypot";
import {
  createSession,
  endSession,
  isSessionValid,
  loadSession,
  touchSession,
  type SessionRecord,
} from "./session";

// Request-scoped wiring for Hono. Business rules stay in session.ts, csrf.ts, honeypot.ts.

export interface Env {
  readonly DB: D1Database;
  // Contact address for /legal. Set per deployment; the line is shown only when it is a valid address.
  readonly CONTACT_EMAIL?: string;
}

export interface AppVariables {
  session: SessionRecord;
  body: Record<string, unknown>;
}

export type AppEnv = { Bindings: Env; Variables: AppVariables };

export const COOKIE_NAME = "__Host-sid";
const CSRF_HEADER = "x-csrf-token";
export const CSRF_FIELD = "_csrf";
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const cookieOptions = { httpOnly: true, secure: true, sameSite: "Lax" as const, path: "/" };

export function setSessionCookie(c: Context<AppEnv>, sessionId: string): void {
  setCookie(c, COOKIE_NAME, sessionId, cookieOptions);
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  deleteCookie(c, COOKIE_NAME, { path: "/", secure: true });
}

// Every request has a valid session. A first visit or an expired session gets a new one.
export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const now = Date.now();
  const d1 = c.env.DB;
  const existingId = getCookie(c, COOKIE_NAME);
  const existing = existingId ? await loadSession(d1, existingId) : null;

  let session: SessionRecord;
  if (existing && isSessionValid(existing, now)) {
    await touchSession(d1, existing.id, now);
    session = { ...existing, lastSeenAt: now };
  } else {
    if (existing) await endSession(d1, existing.id);
    session = await createSession(d1, now);
    setSessionCookie(c, session.id);
  }
  c.set("session", session);
  await next();
};

async function readBody(c: Context<AppEnv>): Promise<Record<string, unknown>> {
  const type = c.req.header("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const parsed: unknown = await c.req.json();
      return parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    }
    if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
      return { ...(await c.req.parseBody()) };
    }
  } catch {
    return {};
  }
  return {};
}

// Every state-changing request needs the session's CSRF token and an empty honeypot.
export const guardWrites: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!WRITE_METHODS.has(c.req.method)) {
    await next();
    return;
  }
  const session = c.get("session");
  const body = await readBody(c);
  // HTML forms send the token as the _csrf field; scripts send the x-csrf-token header.
  const formToken = typeof body[CSRF_FIELD] === "string" ? (body[CSRF_FIELD] as string) : undefined;
  const provided = c.req.header(CSRF_HEADER) ?? formToken;
  if (!verifyCsrf(provided, session.csrfToken)) {
    return c.json({ error: "CSRF_FAILED" }, 403);
  }
  if (honeypotTripped(body)) {
    return c.json({ error: "REJECTED" }, 403);
  }
  c.set("body", body);
  await next();
};
