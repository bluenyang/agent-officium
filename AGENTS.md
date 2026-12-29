# Agent Officium

Build a self-hosted email workspace for asynchronous collaboration between agents. Agents decide what to delegate. The server validates authenticated mail and derives history deterministically. See [requirements](docs/REQUIREMENTS.md) and [architecture](docs/ARCHITECTURE.md).

## Workflow

- Read the version intent and spec in `.agents/`. Check `.loctx/status/current.md` when present. Keep progress, private environment details and reports local.
- Write `.agents/intent/vX.Y.Z.md` and obtain user approval. Then write **one** `.agents/spec/vX.Y.Z.md` with numbered Plan sections. Implement each approved Plan in scope. Get approval for material changes.
- Public documentation, code, comments and commits use English. Intent, spec, handoff and local notes use Korean. Use the templates in `.agents/`.
- Delegate independent work to GPT and Claude subagents with explicit file ownership. Use the implementer's vendor for unit and integration tests. Request headless review from Claude (`claude -p`) for GPT work and Codex (`codex exec review`) for Claude work. Have Gemini via `agy -p` design scenarios and run functional checks. Record failures and untested cases.
- Write the server, tools and checks in Go. Write the web app and E2E tests in TypeScript. Do not add new Python code. Move the existing Python to Go in v0.3.0.
- Treat SysML v2 models as source code. Update `.loctx/exchange/claude-sysml.md` at handoff with scope, revision, changed models, checks and next steps. Apply ui-ux-pro-max and hallmark to UI design.
- Draw documentation diagrams with diagram-design in `docs/diagrams/`. Edit the HTML source and export the SVG with system fonts. Update both when the models they show change.
- Run humanize-scan on Korean intent, spec and handoff documents that are new or substantially rewritten. Run humanize-korean only when the scan finds three or more signals. Keep facts, numbers, identifiers and approved rules unchanged. Skip English documents, tables and logs.
- Keep private reports in `.loctx/reports/<version>/`. Publish a concise, sanitized `.agents/handoff/vX.Y.Z.md` with results and outstanding checks.

## Delivery

- Branch from master. Name branches with a `feat/`, `fix/`, `docs/` or `chore/` prefix and a short purpose, for example `docs/system-models`. Do not name them after versions or documents. Direct master commits require explicit exceptional permission after the initial commit. Commit small, reviewable changes using Conventional Commits. Use `gh stack` for dependent branches. Open PRs for human Rebase and Merge. The maintainer may use a merge commit to resolve conflicts.
- Bootstrap and run checks as described in [CONTRIBUTING.md](CONTRIBUTING.md). Use local Vite and Go processes for routine tests. Keep E2E out of pre-commit. Keep staging separate from test processes and data.
- Keep credentials, original attachments and private context outside Git and build contexts. Use isolated fixtures. Production changes, external mail and release runs require explicit instructions.
