# Development setup

This file replaces `ENV/DEVELOPMENT.md`, because `ENV/` is excluded from git by `.gitignore`.

## Requirements

- Node.js 22 or later
- npm (ships with Node.js)

## First-time setup

```sh
npm ci
```

## Commands

| Purpose | Command |
|---|---|
| Install | `npm ci` |
| Lint | `npm run lint` |
| Type check | `npm run typecheck` |
| Test | `npm test` |
| Build (dry run, writes `dist/`) | `npm run build` |
| Local server | `npm run dev` |

## Secrets

- Pass secrets only through environment variables.
- Local Wrangler secrets go in `.dev.vars`. This file is git-ignored. Never commit it.
- `.env` and `.env.*` are git-ignored. `.env.example` is the only committed example.
- Before committing, run `git status` and confirm the staged list.

## Pre-commit guard

Install the guard once per clone:

```sh
ln -s ../../scripts/pre-commit.sh .git/hooks/pre-commit
```

The guard refuses secret-like files and runs lint, type check, and tests. It does not replace the security review, which is a separate step before commit.

## Continuous integration

`.github/workflows/ci.yml` runs install, lint, type check, test, and build on every pull request and on pushes to `main`.
