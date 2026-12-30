# Contributing

Read [AGENTS.md](AGENTS.md) for the approval and review process. Use a topic branch from `master`. Keep each commit independently reviewable, for example `feat(web): show the running revision`. Use `gh stack init`, `gh stack add` and `gh stack submit` for dependent changes. The maintainer merges PRs using Rebase and Merge, or a merge commit when conflicts require one.

## Checks

Run `bash script/bootstrap.sh` once per clone. Lefthook checks staged files, commit messages and outgoing commits. It leaves your edits intact. Run `pnpm format` to apply formatting and inspect changes before staging.

- `pnpm check` checks formatting, lint, Vue types and SysML models.
- `pnpm test` runs web, Go, release, model and integration tests.
- `pnpm exec playwright install chromium` installs the browser for `pnpm test:e2e`. Run this test separately from commits. It starts its own servers, so stop `pnpm dev` first.
- `go -C apps/server test -race ./...` runs the race detector with a C compiler.
- `.loctx/bin/actionlint` validates workflows. Run `../../.loctx/bin/govulncheck ./...` from `apps/server` for dependency checks.

## Screen changes

Screens read data through `apps/web/src/workspace/data/source.ts` only. Keep visible text in `messages.ts` and render mail as text, never as HTML. Style inputs, buttons and dialogs through `AppInput`, `AppButton` and `AppDialog`, because Nuxt UI variants override shared classes. Open [every screen and state](docs/design/screens.md#open-the-screens) in both themes, and add new screens to `test/e2e/accessibility.spec.ts`.

## Model changes

Treat [SysML models](docs/sysml/README.md) as code. Never reuse a requirement identifier. Give each new requirement a responsible part and a verification case. When a rule changes, update `messages.sysml` or `states.sysml`, `test/model/replay.py`, the scenarios and [requirements](docs/REQUIREMENTS.md) together. Run `bash script/model-pilot.sh` before merging.

## Pull requests

Include the approved Plan, tests, limitations and any changes to interfaces in your PR. Use synthetic fixtures and exclude private reports. Report security issues [privately](SECURITY.md).
