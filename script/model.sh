#!/usr/bin/env bash
# Check every SysML model under a directory as one project.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
tool="$root/.loctx/bin/sysmlv2"
library="$root/.loctx/sysml-library/current"
directory=${1:-$root/docs/sysml}

if [[ ! -x $tool || ! -d $library/ ]]; then
  echo "SysML tools are missing. Run bash script/tools.sh" >&2
  exit 1
fi
mapfile -d '' models < <(find "$directory" -name '*.sysml' -print0 | sort -z)
if (( ${#models[@]} == 0 )); then
  echo "No SysML models in $directory" >&2
  exit 1
fi
"$tool" fmt --check "${models[@]}"
"$tool" check --strict --lib "$library/" "${models[@]}"
