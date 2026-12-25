#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .loctx/{status,exchange,reports,references,staging}
if [[ -e .loctx/.gitignore ]]; then
  if [[ $(cat .loctx/.gitignore) != '*' ]]; then
    echo "Conflicting .loctx/.gitignore; expected a single *" >&2
    exit 1
  fi
else
  echo '*' > .loctx/.gitignore
fi

if git config --get core.hooksPath >/dev/null; then
  echo "Custom core.hooksPath detected; resolve it before installing Lefthook." >&2
  exit 1
fi
hooks=$(git rev-parse --git-path hooks)
for hook in pre-commit commit-msg pre-push; do
  if [[ -e $hooks/$hook ]] && ! grep -q 'lefthook' "$hooks/$hook"; then
    echo "Existing hook at $hooks/$hook" >&2
    exit 1
  fi
done
pnpm install --frozen-lockfile
bash script/tools.sh
pnpm exec lefthook install
