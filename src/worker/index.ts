import { Hono } from "hono";

// Minimal Worker entry for environment setup (issue #1).
// It has no product behavior. Routes are added by later issues.
const app = new Hono();

app.get("/", (c) => c.text("ok"));

export default app;
