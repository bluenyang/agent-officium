#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
zero=0000000000000000000000000000000000000000

# An empty base scans the full history of head.
scan() {
  local base=$1 head=$2
  [[ $head != "$zero" ]] || return 0
  head=$(git rev-parse --verify --end-of-options "$head^{commit}")
  if [[ $base == "$zero" ]]; then
    base=$(git merge-base refs/remotes/origin/master "$head" 2>/dev/null || true)
  fi
  local range=()
  if [[ -n $base ]] && git cat-file -e "$base^{commit}" 2>/dev/null; then
    if [[ $base == "$head" ]]; then return 0; fi
    range=(--since-commit "$base")
  fi
  # Only expose detector names and source locations. Raw findings may contain secrets.
  .loctx/bin/trufflehog git "file://$PWD" --branch "$head" "${range[@]}" \
    --no-update --no-verification --fail --fail-on-scan-errors --json |
    python3 -c '
import json, sys
for line in sys.stdin:
    finding = json.loads(line)
    source = finding["SourceMetadata"]["Data"]["Git"]
    print(finding["DetectorName"], source.get("file"), source.get("line"), source.get("commit"))
'
}

if [[ $# == 2 && $1 == --all ]]; then
  scan "" "$2"
elif [[ $# == 2 ]]; then
  scan "$1" "$2"
elif [[ $# == 0 ]]; then
  while read -r local_ref local_sha remote_ref remote_sha; do
    scan "$remote_sha" "$local_sha" </dev/null
  done
else
  echo "Usage: script/scan.sh [BASE_SHA HEAD_SHA | --all HEAD_SHA]" >&2
  exit 2
fi
