# Deployment configuration

Settings that differ per deployment are read from the environment. They are not stored in this repository.

## CONTACT_EMAIL (optional)

- Shown on `/legal` as "Contact the publisher at {email}." (Japanese: `?lang=ja`).
- The line appears only when the value is set and looks like an email address (no spaces, one `@`, a dot after it). Any other value is not shown.
- Set it in the Cloudflare dashboard (Workers, Settings, Variables) or with `wrangler secret put CONTACT_EMAIL`.
- For local development, put `CONTACT_EMAIL=...` in `.dev.vars`. That file is git-ignored. Do not commit it.

After changing the value, redeploy or wait for the dashboard change to apply, then check `/legal`.
