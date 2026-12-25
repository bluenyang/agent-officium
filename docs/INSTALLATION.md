# Installation

## Development

Use a Linux amd64 or arm64 checkout with Bash, Git, curl, tar, sha256sum, util-linux, Python 3.11+, a C compiler, Node 26.14.0, pnpm 12.26.0 and Go 1.27.5. Run from the repository root.

```sh
bash script/bootstrap.sh
pnpm dev
```

Bootstrap installs pinned tools in `.loctx/bin` and Lefthook in the checkout. It preserves existing local notes. The web server uses `127.0.0.1:5173`. The API uses `127.0.0.1:8080`. Stop both with Ctrl+C. Run `pnpm dev:web` and `pnpm dev:server` separately to debug one process. Set `SERVER_ORIGIN` for a separate Vite process using a custom backend address.

## Single binary

```sh
COMMIT=$(git rev-parse HEAD) VERSION=dev pnpm build
LISTEN_ADDR=127.0.0.1:8080 bin/officium
```

In a second terminal run `bin/officium healthcheck` with the same address. Query `curl -fsS http://127.0.0.1:8080/api/version` to compare the build revision. Use SIGTERM for graceful shutdown.

## Docker Compose

For a fresh installation from source, use Docker with the Compose plugin and a free host port. From `docker/` run

```sh
docker compose -f compose.yaml -f compose.dev.yaml up -d
docker compose -f compose.yaml -f compose.dev.yaml ps
docker compose -f compose.yaml -f compose.dev.yaml logs officium
docker compose -f compose.yaml -f compose.dev.yaml down
```

Set `OFFICIUM_PORT` to avoid a port conflict. Use `COMMIT` with the full Git SHA to identify a development build. After publication, set `OFFICIUM_VERSION` to an available GHCR tag and run `docker compose -f compose.yaml up -d`. A standalone distribution example is in [compose.example.yaml](../docker/compose.example.yaml). The host defaults to loopback. See the [operator guide](public/README.md) for staging and manual releases.
