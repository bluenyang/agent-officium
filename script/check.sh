#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
export PATH="$PWD/node_modules/.bin:$PWD/.loctx/bin:$PATH"

if [[ ${1:-} == --staged ]]; then
  # Run against the index, including staged configuration, without touching unstaged edits.
  snapshot=$(mktemp -d)
  trap 'rm -rf "$snapshot"' EXIT
  git checkout-index --all --prefix="$snapshot/"
  web=()
  format=()
  check_go=false
  check_model=false
  while IFS= read -r -d '' file; do
    case "$file" in
      apps/server/*.go|apps/server/go.mod|apps/server/go.sum|.golangci.yml) check_go=true ;;
      docs/sysml/*.sysml) check_model=true ;;
    esac
    [[ -f $snapshot/$file ]] || continue
    case "$file" in
      *.js|*.mjs|*.ts|*.vue) web+=("./$file"); format+=("./$file") ;;
      pnpm-lock.yaml) ;;
      *.json|*.yaml|*.yml|*.html|*.css) format+=("./$file") ;;
    esac
  done < <(git diff --cached --name-only --no-renames -z)
  cd "$snapshot"
  if (( ${#web[@]} )); then oxlint --no-error-on-unmatched-pattern "${web[@]}"; fi
  if (( ${#format[@]} )); then oxfmt --check --no-error-on-unmatched-pattern "${format[@]}"; fi
  if "$check_model"; then bash "$root/script/model.sh" "$snapshot/docs/sysml"; fi
  if ! "$check_go"; then exit 0; fi
else
  oxlint apps/web script test
  oxfmt --check .
  pnpm --dir apps/web typecheck
  bash script/model.sh
fi

cd apps/server
golangci-lint run ./...
