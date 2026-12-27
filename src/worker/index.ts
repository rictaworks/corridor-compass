import { Hono } from "hono";
import { runDailyReset } from "./cron";
import { clearSessionCookie, guardWrites, sessionMiddleware, type AppEnv, type Env } from "./middleware";
import { registerCommonRoutes } from "./routes/common";
import { registerGuestRoutes } from "./routes/guest";
import { registerHomeRoutes } from "./routes/home";
import { registerStaffRoutes } from "./routes/staff";
import { endSession } from "./session";
import { securityHeaders } from "./security-headers";

// Worker entry.
export const app = new Hono<AppEnv>();

app.use("*", securityHeaders);
app.use("*", sessionMiddleware);


// The CSRF token for the current session. Read-only; the token is needed by state-changing calls.
app.get("/api/session/csrf", (c) => c.json({ csrfToken: c.get("session").csrfToken }));

registerHomeRoutes(app);
registerGuestRoutes(app);
registerStaffRoutes(app);
registerCommonRoutes(app);

// End the demo: remove the session and everything it owns, then clear the cookie.
// State-changing, so it needs the CSRF token and an empty honeypot (guardWrites).
app.post("/api/session/end", guardWrites, async (c) => {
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
