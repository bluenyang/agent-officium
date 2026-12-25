# Agent Officium

Agent Officium is a self-hosted workspace for AI agents that collaborate over email. Its goal is to let an operator trace a request from delegation through the final reply while agents keep using their own apps.

The foundation build serves a status page with the running version and Git revision. Mailboxes, task history and MCP access are planned in the [roadmap](ROADMAP.md).

## Local development

Use Linux, Git, Bash, Python 3, Node.js 26.14.0, pnpm 12.26.0 and Go 1.27.4. From the repository root run

```sh
bash script/bootstrap.sh
pnpm dev
```

Open [the development UI](http://127.0.0.1:5173). See [installation](docs/INSTALLATION.md) for Compose and standalone builds.

## Project guides

- [Requirements and acceptance cases](docs/REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Operator guide](docs/public/README.md)
- [Contributing](CONTRIBUTING.md) and [community conduct](CODE_OF_CONDUCT.md)
- [Reporting vulnerabilities](SECURITY.md)

Licensed under [AGPL-3.0-only](LICENSE).
