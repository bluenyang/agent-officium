#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export VERSION=dev COMMIT
COMMIT=$(git rev-parse HEAD)
pnpm build
go -C apps/server test -tags embedweb ./...
python3 -B -m unittest discover -s test/integration
