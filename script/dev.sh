#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export LISTEN_ADDR=${LISTEN_ADDR:-127.0.0.1:8080}
export SERVER_ORIGIN="http://$LISTEN_ADDR"

# Process groups include the child started by go run and Vite's workers.
setsid pnpm dev:server &
server=$!
setsid pnpm dev:web &
web=$!
cleanup() {
  kill -TERM -- "-$server" "-$web" 2>/dev/null || true
  wait || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM
wait -n "$server" "$web"
