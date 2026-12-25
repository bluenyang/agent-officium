#!/usr/bin/env bash
set -euo pipefail
subject=$(head -n 1 "$1")
pattern='^(feat|fix|build|chore|ci|docs|perf|refactor|revert|style|test)(\([a-zA-Z0-9./_-]+\))?!?: [^[:space:]].*$'
if ! [[ $subject =~ $pattern ]]; then
  echo "Use Conventional Commits, e.g. feat(web): show the running revision" >&2
  exit 1
fi
