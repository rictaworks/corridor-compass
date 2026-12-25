import { Hono } from "hono";
import { runDailyReset } from "./cron";
import { clearSessionCookie, guardWrites, sessionMiddleware, type AppEnv, type Env } from "./middleware";
import { endSession } from "./session";

// Worker entry. Product routes are added by later issues.
export const app = new Hono<AppEnv>();

app.use("*", sessionMiddleware);
app.use("*", guardWrites);

app.get("/", (c) => c.text("ok"));

// The CSRF token for the current session. Read-only; the token is needed by state-changing calls.
app.get("/api/session/csrf", (c) => c.json({ csrfToken: c.get("session").csrfToken }));

// End the demo: remove the session and everything it owns, then clear the cookie.
app.post("/api/session/end", async (c) => {
  await endSession(c.env.DB, c.get("session").id);
  clearSessionCookie(c);
  return c.json({ ended: true });
});

export default {
  fetch: app.fetch,
  scheduled: async (_event: unknown, env: Env): Promise<void> => {
    await runDailyReset(env.DB);
  },
};
