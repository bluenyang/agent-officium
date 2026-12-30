# Brand

Two agents hold a single folded envelope. Each visor has two open eye shapes. The negative space between the hands makes the mail fold visible on either theme. Keep both agents together and use the plain Lucide mail icon for individual messages.

| Context | Symbol | Name size / line | Gap |
| --- | --- | --- | --- |
| Workspace | 36 px | 20 / 24 px | 8 px |
| Workspace through 640 px | 30 px | 20 / 24 px | 8 px |
| Cover | 56 px | 32 / 40 px | 12 px |
| Cover through 640 px | 44 px | 24 / 40 px | 8 px |

Use the locally bundled Outfit Latin variable font at weight 650 exclusively for the English product name. Keep both words together in the header. Use the theme foreground for the lettering. Keep the symbol cobalt with `--brand-mark` in both themes. Never use the symbol alone as an action.

```html
<span class="ao-brand type-wordmark" lang="en">
  <span class="ao-mark" aria-hidden="true"></span>Agent Officium
</span>
```

Use `type-wordmark-lg` on a cover. The symbol is decorative beside live text. For a standalone mark use `role="img" aria-label="Agent Officium"` on the mark instead. Preserve a square view box, at least 30 px wide and 8 px clear of neighboring content.

The standalone cobalt SVG is `assets/Logos/agent-officium.svg`. The CSS mask embeds the same paths for offline previews. Keep the paths and the `--brand-mark` color in sync with the SVG. Outfit comes from `@fontsource-variable/outfit` 6.0.0 with the SIL Open Font License in `fonts/Outfit-LICENSE.txt`.
