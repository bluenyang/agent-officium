#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=${VERSION:-dev}
commit=${COMMIT:-local}
if [[ ! $version =~ ^[A-Za-z0-9._-]+$ || ! $commit =~ ^([0-9a-f]{40}|local)$ ]]; then
  echo "Invalid VERSION or COMMIT" >&2
  exit 1
fi
if [[ $version != dev && $commit == local ]]; then
  echo "Release builds require a full Git SHA" >&2
  exit 1
fi
pnpm --dir apps/web build
mkdir -p bin
# Embed only the fresh Vite output. Old hashed bundles must not survive a rebuild.
rm -rf apps/server/dist
cp -R apps/web/dist apps/server/dist
CGO_ENABLED=0 go -C apps/server build -trimpath -tags embedweb \
  -ldflags "-X main.version=$version -X main.commit=$commit" -o ../../bin/officium .
