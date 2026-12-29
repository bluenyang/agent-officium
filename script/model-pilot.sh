#!/usr/bin/env bash
# Cross-check the models with the reference implementation. Needs Docker and about 130 MB.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
version=0.64.0
digest=f6d1a50d1446396c8a1c060d84a448fbb498f178ceea99d7e232a50354afa7ac
java=eclipse-temurin@sha256:a23dfdaf46f0fed2a5332565fe504fc02cfe0149ca68f6a58722ab96020cf68d
directory=${1:-$root/docs/sysml}
pilot="$root/.loctx/sysml-pilot/$version"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

if [[ ! -d $pilot ]]; then
  mkdir -p "${pilot%/*}"
  curl -fsSL --retry 3 -o "$tmp/kernel.zip" \
    "https://github.com/Systems-Modeling/SysML-v2-Pilot-Implementation/releases/download/2026-10/jupyter-sysml-kernel-$version.zip"
  echo "$digest  $tmp/kernel.zip" | sha256sum -c -
  staged=$(mktemp -d "${pilot%/*}/partial.XXXXXXXX")
  python3 -m zipfile -e "$tmp/kernel.zip" "$staged"
  chmod 755 "$staged"
  mv -T "$staged" "$pilot"
fi

mkdir "$tmp/work"
cp "$root/test/model/PilotCheck.java" "$tmp/work/"
mapfile -d '' models < <(cd "$directory" && find . -name '*.sysml' -print0 | sort -z)
if (( ${#models[@]} == 0 )); then
  echo "No SysML models in $directory" >&2
  exit 1
fi
(cd "$directory" && cp --parents "${models[@]}" "$tmp/work/")
chmod -R a+rX "$tmp"
docker run --rm --network none --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges --user 65532:65532 \
  --volume "$pilot/sysml:/pilot:ro,z" --volume "$tmp/work:/work:ro,z" --workdir /work \
  "$java" java -cp "/pilot/jupyter-sysml-kernel-$version-all.jar" PilotCheck.java /pilot/sysml.library "${models[@]}"
