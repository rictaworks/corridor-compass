#!/usr/bin/env bash
# Pre-commit guard for corridor-compass.
#
# 1. Refuses to commit staged files that look like secrets.
# 2. Runs lint, type check and tests.
#
# It never deletes files. Install with:
#   ln -s ../../scripts/pre-commit.sh .git/hooks/pre-commit
#
# The security review required by DOCS/DEVELOPMENT.md is a separate, manual step
# (run the security-reviewer checklist on the staged diff before committing).

set -euo pipefail

staged="$(git diff --cached --name-only --diff-filter=ACMR)"

# Secret-like names. .env.example is allowed (see .gitignore).
secret_hits="$(printf '%s\n' "$staged" \
  | grep -E '(^|/)(\.env(\..*)?|\.dev\.vars|.*\.pem|.*\.key)$' \
  | grep -vE '(^|/)\.env\.example$' || true)"

if [ -n "$secret_hits" ]; then
  echo "pre-commit: refusing to commit secret-like files:" >&2
  printf '  %s\n' $secret_hits >&2
  echo "Unstage them with: git restore --staged <file>" >&2
  exit 1
fi

echo "pre-commit: staged files"
printf '  %s\n' $staged

npm run --silent lint
npm run --silent typecheck
npm test --silent
