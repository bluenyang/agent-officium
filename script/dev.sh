#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export LISTEN_ADDR=${LISTEN_ADDR:-127.0.0.1:8080}
# Vite needs a concrete address when the server listens on every interface.
case ${LISTEN_ADDR%:*} in
  ""|0.0.0.0) SERVER_ORIGIN="http://127.0.0.1:${LISTEN_ADDR##*:}" ;;
  "[::]") SERVER_ORIGIN="http://[::1]:${LISTEN_ADDR##*:}" ;;
  *) SERVER_ORIGIN="http://$LISTEN_ADDR" ;;
esac
export SERVER_ORIGIN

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
