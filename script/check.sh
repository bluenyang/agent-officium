#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/node_modules/.bin:$PWD/.loctx/bin:$PATH"

if [[ ${1:-} == --staged ]]; then
  # Run against the index, including staged configuration, without touching unstaged edits.
  snapshot=$(mktemp -d)
  trap 'rm -rf "$snapshot"' EXIT
  git checkout-index --all --prefix="$snapshot/"
  web=()
  format=()
  check_go=false
  while IFS= read -r -d '' file; do
    case "$file" in
      apps/server/*.go|apps/server/go.mod|apps/server/go.sum|.golangci.yml) check_go=true ;;
    esac
    [[ -f $snapshot/$file ]] || continue
    case "$file" in
      *.js|*.mjs|*.ts|*.vue) web+=("./$file"); format+=("./$file") ;;
      pnpm-lock.yaml) ;;
      *.json|*.yaml|*.yml|*.html|*.css) format+=("./$file") ;;
    esac
  done < <(git diff --cached --name-only --no-renames -z)
  cd "$snapshot"
  if (( ${#web[@]} )); then oxlint "${web[@]}"; fi
  if (( ${#format[@]} )); then oxfmt --check "${format[@]}"; fi
  if ! "$check_go"; then exit 0; fi
else
  oxlint apps/web script test
  oxfmt --check .
  pnpm --dir apps/web typecheck
fi

cd apps/server
golangci-lint run ./...
