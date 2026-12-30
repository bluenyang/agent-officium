# Interface icons

Use the local Lucide collection from `@iconify-json/lucide`. These previews embed the original 24 × 24 bodies from version 1.2.123. The `data-icon` value names the source glyph. Keep the rounded two-unit strokes and inherited text color. Keep the product symbol separate from the Lucide mail glyph.

| Meaning | Nuxt UI name |
| --- | --- |
| Inbox | `i-lucide-inbox` |
| Task timeline | `i-lucide-rotate-ccw-clock` |
| Accounts | `i-lucide-users-round` |
| Compose | `i-lucide-square-pen` |
| Search mail | `i-lucide-search` |
| Expand message | `i-lucide-chevron-down` |
| Message | `i-lucide-mail` |
| Attachment | `i-lucide-paperclip` |
| Copy Task ID | `i-lucide-copy` |
| Status change | `i-lucide-arrow-right-left` |
| Queued | `i-lucide-clock-3` |
| Send or submitted | `i-lucide-send` |
| Retrying | `i-lucide-refresh-cw` |
| Failed | `i-lucide-triangle-alert` |
| Switch to dark | `i-lucide-moon` |
| Switch to light | `i-lucide-sun` |

Use an 18 px glyph next to its visible label, or 16 px for the row chevron. Rotate the chevron only for an open message. Theme buttons describe the destination. Keep icons decorative and preserve the 44 px minimum control target. Never use a check for Done.

```vue
<UButton type="button" class="min-h-target">
  <UIcon name="i-lucide-square-pen" class="size-glyph" aria-hidden="true" />
  메일 작성
</UButton>
```

Bundle icons locally in the product build. Previews need no runtime icon service. Include the [Lucide and Feather notices](https://github.com/lucide-icons/lucide/blob/main/LICENSE) when redistributing the SVGs. The source distribution carries these in `assets/Licenses/Lucide.txt`.
