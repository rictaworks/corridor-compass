import type { Hono } from "hono";
import { guardWrites, clearSessionCookie, type AppEnv } from "../middleware";
import { endSession } from "../session";
import { loadFloorPlan } from "../planRepo";
import { messages } from "../i18n";
import { page } from "../render/html";
import { aboutScreen, homeScreen } from "../render/homeScreens";

// Demo Home, About, and the End demo control (instructions.md 10.1, 11.3).

function markerMap(plan: Awaited<ReturnType<typeof loadFloorPlan>>): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of plan.markers) if (!m.retired && !map.has(m.nodeId)) map.set(m.nodeId, m.id);
  return map;
}

export function registerHomeRoutes(app: Hono<AppEnv>): void {
  app.get("/", async (c) => {
    const plan = await loadFloorPlan(c.env.DB, c.get("session").id);
    c.header("Cache-Control", "no-store");
    const body = homeScreen({ plan, markerByNode: markerMap(plan), csrf: c.get("session").csrfToken }, messages);
    return c.html(page(messages["app.name"] ?? "", body, { theme: "dark" }), 200);
  });

  app.get("/about", (c) => {
    c.header("Cache-Control", "no-store");
    return c.html(page(messages["about.title"] ?? "", aboutScreen(c.get("session").csrfToken, messages), { theme: "dark" }), 200);
  });

  // End demo, as an HTML form: removes the session and all its rows, then returns to Demo Home.
  app.post("/demo/end", guardWrites, async (c) => {
    await endSession(c.env.DB, c.get("session").id);
    clearSessionCookie(c);
    return c.redirect("/", 303);
  });
}
