# Design system

`agent-officium/` is an unmodified export of the Agent Officium design system. Read [DESIGN.md](agent-officium/DESIGN.md) before changing the interface, then the guide for each component in `agent-officium/components/`.

- **Source** `bluenyang/design-system`, `src/agent-officium`, commit `fcff831`
- **Update** Run `pnpm ds export agent-officium --to <this directory>` in the source repository and record the new commit here. The export replaces the whole folder.
- **Changes** Make design changes in the source repository. Keep product layout in the Vue components or `apps/web/src/style.css`.
- **Preview script** `scripts/behaviors.js` only serves standalone previews. Do not import it.
- **Licenses** The build ships the Outfit font, so `apps/web/public/licenses/Outfit.txt` ships with it. Update that copy with the font. Add the Lucide notice there when the first icon is used.
