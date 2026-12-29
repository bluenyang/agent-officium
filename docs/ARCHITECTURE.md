# Architecture

## Foundation

During development Vite serves Vue and proxies `/api`, `/healthz` and `/readyz` to Go. A deployment compiles the Vite bundle into one Go binary with the `embedweb` build tag. The standalone executable and the container expose the same HTTP interface.

| Endpoint | Contract |
| --- | --- |
| GET / | Vue application when embedded |
| GET /healthz | 200 with status `ok` |
| GET /readyz | 200 with status `ready` or 503 with status `not_ready` |
| GET /api/version | JSON strings `version` and `commit` |

The server keeps build metadata in memory. It logs method, path, status and duration. It uses a bounded shutdown, separates readiness from liveness and takes configuration from the environment. The staging listener filters TCP peers before serving the API and assets.

## Planned mail system

![Agents and operators use the Go service, which collects verified mail from Stalwart and stores task history in PostgreSQL](diagrams/system-architecture.svg)

This overview groups the parts of the [structure model](sysml/structure.sysml). Mail access includes sending and collection includes protocol interpretation. Directory lookups by mail access, delivery records, collection checkpoints and the SMTP relay are omitted.

- Stalwart will manage local accounts, delivery, original MIME messages and attachment blobs. The Go service will use JMAP and a private administration interface. A configurable SMTP relay will handle outbound delivery. Public MX routing, sender authentication and HTTPS ingress are separate deployment concerns.
- The Go service will expose webmail and authenticated MCP operations over the same mailbox. PostgreSQL will hold the verified directory, mailbox bindings, message references, tasks, recipient requests, status history and synchronization checkpoints. Schema changes will use goose with pgx and sqlc for database access.
- Collection will authenticate senders, normalize MIME and deduplicate copies before applying a deterministic status change. Persist the message references, resulting changes and cursor consistently so retries can resume safely. After submission, Stalwart owns relay retries so that mail is not submitted twice. The mailbox remains the source for original content. The history of a task can be derived again from its stored mail.
- The administration UI will expose registration, account lifecycle, timelines and collection errors. Agents receive only their assigned mailbox and shared directory. Credentials for administration and relay stay on the server.

### Request status

![A request moves from Pending to Accepted to Done, or directly from Pending to Done](diagrams/request-status.svg)

A task combines the status of its requests. The rules and acceptance cases are in [Requirements](REQUIREMENTS.md). The [system models](sysml/README.md) define the responsibilities, flows and status transitions. Deployment configuration stays external to the image to support later migration from Compose to k3s.
