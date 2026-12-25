#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $# != 1 ]]; then
  echo 'Usage: script/stage.sh <commit>' >&2
  exit 2
fi

umask 077
commit=$(git rev-parse --verify --end-of-options "$1^{commit}")
staging=.loctx/staging
mkdir -p "$staging/$commit"
exec 9>"$staging/deploy.lock"
flock -n 9 || { echo 'Another staging deployment is running.' >&2; exit 1; }

snapshot=$(mktemp -d "$staging/$commit/build.XXXXXXXX")
trap 'rm -rf -- "$snapshot"' EXIT
git archive "$commit" | tar -x -C "$snapshot"
(
  cd "$snapshot"
  CI=true pnpm install --frozen-lockfile
  VERSION=dev COMMIT="$commit" CGO_ENABLED=0 pnpm build
)
python3 script/stage.py "$snapshot/bin/officium"
