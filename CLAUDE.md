# Claude Safety Rules

## 削除系コマンドの禁止（重要）

以下のルールはこのワークスペース内のすべての会話で絶対に守られる：

- Claude はファイルまたはディレクトリを削除するコマンドを一切生成してはならない。
  例：rm, rm -rf, rm *, rmdir, unlink, cache --delete,
      lftp mirror --delete, rsync --delete, git clean -df, find -delete 等。

- 削除が必要な場合でも、Claude は削除コマンドを提案せず、
  「手動で削除してください」といった説明に留めること。

- 削除の推奨・削除操作の自動判断も禁止。

- ssh / lftp / デプロイ系スクリプトを生成する場合でも、
  削除コマンドの生成は禁止。

これらはすべての会話・コード生成に適用される。

## シークレット管理（重要）

- `config/master.key` など機密ファイルを `git add` するコードを生成してはならない
- デプロイスクリプト・セットアップ手順でも同様
- シークレットは必ず環境変数（RAILS_MASTER_KEY 等）で渡すこと
- `.gitignore` への追加を確認する手順を必ずコードに含めること
- 初回コミット前に `git status` でステージング確認を促すこと

---

# corridor-compass: project instructions

## Overview

- Demo edition only (`instructions.md`, the source of truth for scope). Fictional sample corridor, no real facility data.
- Guests scan a QR marker at each corridor bay and see their current bay, route to a room, route to an elevator hall, and route to an available exit.
- Staff edit the floor plan, markers, exit availability, emergency-light inspections, and run defect checks.
- Data is session-scoped and reset daily at 03:00 JST (Cron Trigger at 18:00 UTC).
- This software does not replace legally required emergency lighting or evacuation route maps. Exit guidance must always show "follow emergency lighting and staff instructions".
- No AI features, no external APIs, no API keys. Do not use the classifier (Jev) or any generative model.

## Stack

- Cloudflare Workers (TypeScript, `strict`) with Hono for routing, Workers Static Assets for static files.
- Cloudflare D1 for data. Schema lives in `migrations/`.
- Domain Core in `src/core/`: pure TypeScript functions. No import from Hono, D1, Workers APIs, or UI code.
- Worker handlers in `src/worker/` are thin adapters: read D1, call Domain Core, map results to UI strings.
- Web templates and static files in `src/web/`. Icons: Font Awesome, bundled locally (no external CDN). No emoji in UI.
- UI strings in `src/i18n/en.json`. Error codes from Domain Core are mapped to strings there. Never hardcode user-facing text in code.
- Type check: `tsc --noEmit` is required in CI.

## Repository layout

```text
src/core/      Domain Core (instructions.md section 6)
src/worker/    Hono routes and D1 access
src/web/       templates and static files
src/i18n/      en.json
migrations/    D1 schema
test/          unit tests for src/core, and PR user-test scripts in test/pr<N>/
SPEC/          specification and diagrams (reserved)
ENV/           development and production environment notes (created by the environment issue)
DOCS/          development principles and test/review checklists
.claude/agents/ subagent definitions
```

## Commands (planned; `package.json` is created by the environment issue)

- Install: `npm ci`
- Type check: `npm run typecheck` (`tsc --noEmit`)
- Lint: `npm run lint`
- Test: `npm test`
- Build: `npm run build`
- Local run: `npm run dev` (`wrangler dev`)

Until the environment issue is merged, these commands do not exist. Do not claim they passed.

## Development rules

- TDD: plan, then red test, then code, then green test. Do not write code before a failing test exists for the behavior.
- Implement in `src/` only. Scripts for development go outside `src/`.
- Outside pure functions, put logic in classes or functions. No global mutable state.
- Strings that are not user-facing text go in config files, not inline literals. A test must check for hardcoded values in `src/`.
- No fallback behavior. Errors are returned as error codes. Do not silently route to another room or another route.
- Debug traces: each Domain Core function logs entry and exit with trace ID, function name, and result kind. Never log room numbers.
- Native `alert()`, `confirm()`, `prompt()` are forbidden.
- Keep the code minimal. Do not add dependencies unless they remove a real maintenance or security cost.

## Domain invariants (from instructions.md section 8)

- Left and right are always relative to the marker's facing direction, never compass directions.
- Room numbers are matched exactly. No prefix or fuzzy matching. Leading zeros are kept.
- A floor with plan defects shows "This floor's guidance is being prepared" and gives no route.
- If no exit is usable, no route is built. Never guide toward a closed exit.
- Room numbers are not stored and not logged. Marker IDs are random and carry no floor or room information.

## Security rules

- Every state-changing API requires a CSRF token and a honeypot field. Reject when the honeypot has a value.
- Session IDs: 256 bits or more from a CSPRNG. Validate on every request. Never output them in URLs, logs, or pages.
- Cookie: `__Host-` prefix, HttpOnly, Secure, SameSite=Lax, Path=/.
- Every table has `owner_session_id`. Every read and write is scoped to the caller's session. A foreign marker ID returns the same response as an unknown one.
- Escape all output values (bay names, landmark names, room numbers).
- Security review (see `DOCS/` and the security-reviewer agent) runs before every commit. A high-risk finding blocks the commit.
- Secrets: never commit `.env`, `.dev.vars`, or any key file. Pass secrets through environment variables only. Check `.gitignore` before the first commit of any new file type, and run `git status` to confirm staging.

## Workflow (demo edition)

Per issue: issue, then setting and coding, then security review, then add/commit/push, then reviewer and pr-checker, then merge, then user test.

Demo edition skips code-review, audit, security-gate, release and report (see `setup/Claude/ClaudeCode.md`).

1. Read the issue, its dependencies, and `instructions.md`.
2. Write failing tests first.
3. Implement the smallest change that passes.
4. Run lint, typecheck, test, build. Record results in the PR.
5. Security review. Commit and push. Open the PR.
6. Reviewer and pr-checker run before merge. Fix findings, do not open new review rounds for exception-class bugs (record them as exceptions in the PR and as follow-up issues).
7. Squash merge. Close the issue after merge only.
8. The user test is run in Claude Desktop's sandbox with Chrome, and it logs in as a guest. Its steps go in the PR body in plain language for non-engineers.

Merge is complete only when the PR is merged. An issue is not done until it is closed after merge.

## Branch, commit, PR

- Never commit to `main` for `src/**`. Changes to `src/**` must go through a PR. No direct pushes.
- `main` direct pushes are allowed only for AI setup and docs (`CLAUDE.md`, `.claude/`, `DOCS/`, `SPEC/`, `ENV/`, `README.md`).
- Branch name: `claude/issue-<number>`.
- Commit messages are English, short, describe what changed. One logical change per commit. No unrelated changes in one commit.
- PR title and body are English. Use the template in `DOCS/` (Summary, Changes, Impact, Validation, Review, Security Review, Notes) and add the user-test section.
- Do not include model names in commit messages, PR titles, or PR bodies. Use only the attribution lines supplied by the session.
- Do not create a PR unless asked, except as part of an issue flow that the user started.

## Issues

- Issue format follows `setup/Claude/Manager.md`: Purpose, Depends on (`- [ ] #<n>` format, or "none"), Edit scope, Acceptance criteria.
- Environment setup, implementation, and debugging are separate issues.
- Dependencies must point to earlier issues. No cycles.

## UI reference (app-ui/)

- `app-ui/` is the UI reference for all UI implementation and changes. Read `app-ui/README.md` first; it lists each screen and its URL.
- Screens, layout, colours, and status wording follow `app-ui/` (tokens in `app-ui/tokens.css`). Do not invent a new layout when the mock has one.
- The mock is static HTML and does not touch `src/`. Port it into `src/web/` and `src/worker/render/`.
- Wording in the mock is draft. Final public-facing strings (screen text and error text) go in `src/i18n/en.json`. Gemini drafts them, and GPT fact-checks them (setup/Claude/ClaudeCode.md). Claude only organises the facts.
- Status always comes with a word, not colour alone.

## Language

- Web UI: English only.
- Design and chat: Japanese. Everything else, including code, comments, issues, PRs, and commit messages: English.

## Subagents

Subagent definitions live under `.claude/agents/` (implementer, tester, reviewer, pr-checker, security-reviewer). `.claude/` is excluded from this public repository by `.gitignore`, so these files are not in git. Do not force-add them.

## Contact and license

- Contact: set per deployment as CONTACT_EMAIL (see DOCS/deployment-config.md). Do not use personal names in contact fields.
- License: MIT (`LICENSE`).