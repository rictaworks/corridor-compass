import type { MiddlewareHandler } from "hono";

// Security headers for every Worker response (HTML pages, API responses, 404s).
// Static assets get the same values from src/web/static/_headers, because they are served before the Worker runs.
// style-src allows 'unsafe-inline' only for the staff palette swatch (an inline style attribute).
// Scripts stay limited to 'self': the app has no inline script and no external resource.
export const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
  [
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  ],
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
];

// Sets the headers after the route has produced its response, so they also reach 404 and error responses.
export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  for (const [name, value] of SECURITY_HEADERS) {
    c.res.headers.set(name, value);
  }
};
