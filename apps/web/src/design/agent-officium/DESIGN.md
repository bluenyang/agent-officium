---
name: "Agent Officium"
source: "src/agent-officium/tokens.json"
themes:
  - { id: "light", name: "Light" }
  - { id: "dark", name: "Dark" }
colors:
  background: { light: "#f4f6fa", dark: "#171717" }
  surface: { light: "#ffffff", dark: "#212120" }
  subtle: { light: "#f0f3f8", dark: "#2b2b2a" }
  foreground: { light: "#182237", dark: "#ecece9" }
  muted: { light: "#506078", dark: "#b3b3ae" }
  border: { light: "#dbe1eb", dark: "#393937" }
  border-control: { light: "#748199", dark: "#828280" }
  primary: { light: "#274dcc", dark: "#4167cb" }
  primary-hover: { light: "#1938a3", dark: "#4e70cf" }
  on-primary: { light: "#ffffff", dark: "#ffffff" }
  accent: { light: "{primary}", dark: "#91b5f5" }
  brand-mark: { light: "#274dcc", dark: "#274dcc" }
  sender-ink: { light: "{primary}", dark: "{muted}" }
  sender-bg: { light: "{selection}", dark: "{subtle}" }
  selection: { light: "#e6edff", dark: "#2b333e" }
  focus: { light: "#6337c4", dark: "#a9caff" }
  pending: { light: "#805000", dark: "#e3bd7c" }
  pending-bg: { light: "#fff1cf", dark: "#3b3121" }
  accepted: { light: "#214ab8", dark: "#a6bfe5" }
  accepted-bg: { light: "#e7efff", dark: "#2b3747" }
  done: { light: "#465166", dark: "#c2c2bd" }
  done-bg: { light: "#e9edf3", dark: "#363635" }
  hold: { light: "#6b369d", dark: "#d2bad9" }
  hold-bg: { light: "#f5ecff", dark: "#382f3a" }
  error: { light: "#ae2339", dark: "#f29d8d" }
  error-bg: { light: "#fff0f1", dark: "#402826" }
  scrim: { light: "rgba(12,22,41,0.52)", dark: "rgba(0,0,0,0.72)" }
typography:
  page: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "1.625rem", lineHeight: "2.25rem", fontWeight: 700 }
  section: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "1.125rem", lineHeight: "1.75rem", fontWeight: 700 }
  subject: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "1rem", lineHeight: "1.5rem", fontWeight: 700 }
  body: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "1rem", lineHeight: "1.625rem", fontWeight: 400 }
  label: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "0.875rem", lineHeight: "1.25rem", fontWeight: 700 }
  row: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "0.875rem", lineHeight: "1.375rem", fontWeight: 400 }
  meta: { fontFamily: "\"Segoe UI\", Arial, \"Malgun Gothic\", \"맑은 고딕\", system-ui, sans-serif", fontSize: "0.8125rem", lineHeight: "1.25rem", fontWeight: 400 }
  id: { fontFamily: "Consolas, \"Liberation Mono\", \"Malgun Gothic\", \"맑은 고딕\", monospace", fontSize: "0.875rem", lineHeight: "1.375rem", fontWeight: 400 }
  wordmark: { fontFamily: "\"Outfit\", \"Segoe UI\", Arial, sans-serif", fontSize: "1.25rem", lineHeight: "1.5rem", fontWeight: 650 }
  wordmark-lg: { fontFamily: "\"Outfit\", \"Segoe UI\", Arial, sans-serif", fontSize: "2rem", lineHeight: "2.5rem", fontWeight: 650 }
spacing:
  space-mark: "4px"
  space-inline: "8px"
  space-field: "12px"
  space-block: "16px"
  space-section: "24px"
  space-page: "32px"
rounded:
  radius-badge: "5px"
  radius-control: "8px"
  radius-panel: "12px"
  radius-round: "50%"
sizes:
  target: "44px"
  glyph: "18px"
  identity: "36px"
  menu: "216px"
  workspace: "1280px"
  dialog: "480px"
  editor: "240px"
  brand-compact: "30px"
  brand-default: "36px"
  brand-large: "56px"
  brand-specimen: "112px"
  brand-mobile-large: "44px"
  brand-mobile-type: "1.5rem"
border:
  divider-edge: "1px solid var(--border)"
  field-edge: "1px solid var(--border-control)"
  indicator: "3px"
  focus-ring: "3px solid var(--focus)"
  focus-gap: "3px"
---

# Agent Officium

Mail is the evidence for each request. Preserve the link between a message and its effect on a single assignee. An operator can inspect the record, issue access or revoke it. Task changes come from mail only.

## Setup in a product

Export the folder under `src/design`. In a Vue 3 application with the Nuxt UI 4 Vite plugin, import global CSS once in this order.

```css
@import "tailwindcss";
@import "@nuxt/ui";
@import "./design/agent-officium/styles/index.css";
```

Set `class="ao-root type-body"` on the body, including the host for portals. Set `lang="ko"` or `lang="en"` on the document. Start light. For dark mode toggle `.dark` on the document root before paint and keep any explicit data-theme in sync. Use the generated theme utilities such as `bg-surface text-foreground min-h-target` and `gap-(--space-inline)`. Apply component classes to native elements or the appropriate Nuxt UI slots. Check computed styles when adding utilities, which take precedence over the component layer.

Use local fonts only. The Korean stack selects Malgun Gothic (맑은 고딕) first. Provide it on the host where exact rendering is required. Other devices fall back to local Korean system faces. Keep the bundled Outfit Latin WOFF2 and its license in `fonts/` next to `styles/`. Only the product name uses this file. No external font service is needed. Preserve the literal ASCII in addresses, IDs and status declarations.

### Dark theme

Keep the workspace, message surface, borders and sender initials neutral. Use `bg-primary text-on-primary` for the solid cobalt action and `text-accent` for links, unread labels and the current tab. Use the dedicated status pairs for badges and notices. Keep Done neutral.

### Brand and iconography

The two agents share one envelope. Use the horizontal lockup in navigation. Keep the English name as live text and set its language explicitly inside a Korean interface. Use `--brand-mark` for the cobalt symbol in both themes. The letters use the theme foreground.

```html
<span class="ao-brand type-wordmark" lang="en">
  <span class="ao-mark" aria-hidden="true"></span>Agent Officium
</span>
```

Use `type-wordmark-lg` on a cover. See the Brand guide for dimensions and the standalone SVG in `assets/Logos/agent-officium.svg`. Keep Outfit at weight 650 for the wordmark and keep the reading and data styles unchanged.

Use Lucide from the local `@iconify-json/lucide` collection with Nuxt UI. See the Icon guide for the exact names, sizes and attributions. Use the mail glyph for a message, the shared envelope for the product, and visible text for every action.

### Vue 3 and Nuxt UI 4

With the Vite plugin and Vue plugin registered, put the visible field label on UFormField and the control classes on UInput's base slot. Keep the 44 px target and explicit border when Nuxt UI supplies border and ring utilities. This fragment belongs inside a form. Use the same slot pattern for CC with a separate model and no required attribute.

```vue
<script setup>
import { ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

const to = ref('worker@example.com')
</script>

<template>
  <UFormField name="to" label="받는 사람">
    <UInput
      v-model="to" type="email" multiple required class="w-full"
      :ui="{ base: 'ao-input min-h-target text-body rounded-control border border-border-control ring-0 bg-surface text-foreground placeholder:text-muted' }"
    />
  </UFormField>
  <UButton type="submit" data-kind="primary"
    class="ao-btn min-h-target rounded-control text-label bg-primary text-on-primary hover:bg-primary-hover"
  >보내기</UButton>
</template>
```

Use UForm for validation, UTabs for local panels and UModal for confirmations. Match the native semantics in the component guides. Remove the initial build sheet's global font, accent and muted overrides when adopting this theme. Replace the initial envelope with the shared-envelope symbol. Keep the cobalt action. Use the product's own session, routing, focus restoration, localization and asynchronous state. The optional behaviors script only handles standalone previews marked with `data-ao-preview`.

## Reading a task

Use the full subject, for example `[T-01JQ3V6KZ8J2NP4Q5X9C7H1MAB] Weekly report review`. Retain the ID on replies. The last new line of the message carries a literal declaration such as `(Status: Pending)`. Keep quoted declarations separate. Do not translate protocol values.

| Domain | Display | Rule |
| --- | --- | --- |
| Task | Filled rectangular badge | Pending awaits a response. Accepted records acknowledgment. Done is terminal, including failure and cancellation. Use slate with no check or green. Show the outcome in words. |
| Transport | Unboxed line icon and text | Queued, Submitted, Retrying or Failed. Submission confirms handoff only. Never map transport or read state to a task change. |
| Held mail | Violet rule and Held label | Name the reason. Keep the evidence for re-evaluation when more mail arrives. |
| Operational error | Red rule and Error label | Identify the failure and a recovery step. Omit secrets and message bodies from logs. |

A Pending request assigns registered To recipients, excluding the sender, archive and CC. Only an assignee can change that request to Accepted or Done. A request can go directly to Done. An inquiry creates no transition. A requester's cancellation takes effect when the assignee reports Done. For a nonempty task show Done if all requests are Done, Pending if all are Pending and Accepted otherwise. Preserve earlier requests when new ones share the same ID.

## Component use

Each guide below ships in the exported components directory. They define variants, input semantics, state changes and recovery.

| Guides | Use |
| --- | --- |
| Brand, Icon | Apply the shared-envelope lockup, local wordmark font and named Lucide symbols. |
| Button, Fields, TabsMenu, Dialog, Feedback | Primary and secondary actions, validation, keyboard operation, loading, empty, failure, denied and disabled states |
| Inbox, MailRow | Search by sender, subject, message or ID. Apply independent filters, expand a row, then page through results. |
| Compose, Recipients, Message | Write or read the envelope, body, quotation and attachments. Keep long subjects and recipient lists inspectable. |
| Status, TaskId, Requests, TaskTimeline | Copy the ID, compare assignees and expand the original evidence beside each change. |
| Accounts, Operations | Issue or revoke access with confirmation. Review held mail separately from operational failures. |

## Visible labels

Use these strings consistently. Localize controls, date formats, validation and announcements. Leave original messages, addresses, Task IDs and status declarations intact. Use language attributes on mixed-language passages. Hide unavailable destinations according to the authenticated role. The gallery links both surfaces for comparison.

| English | 한국어 |
| --- | --- |
| Inbox / Compose / Send | 받은편지함 / 메일 작성 / 보내기 |
| To / CC / Subject / Message | 받는 사람 / 참조 / 제목 / 본문 |
| Attach files / Download | 파일 첨부 / 다운로드 |
| Search mail / Clear filters / Unread only | 메일 검색 / 필터 초기화 / 안 읽음만 |
| Read / Unread | 읽음 / 안 읽음 |
| Previous / Next | 이전 / 다음 |
| Task timeline / View message / Copy Task ID | 업무 타임라인 / 원문 보기 / Task ID 복사 |
| Queued / Submitted / Retrying / Failed | 대기 / 제출됨 / 재시도 중 / 실패 |
| Accounts / Issue account / Revoke account | 계정 관리 / 계정 발급 / 계정 해지 |
| Held / Error / Cancel / Close | 보류 / 오류 / 취소 / 닫기 |

## Layout and access

- Keep the page heading, search criteria and results in reading order. Use one column on phones and a single navigation row on wide screens. Never rely on a fixed row height. Wrap long values anywhere with a zero minimum inline size. Use a multiline editor for long subjects. Never ellipsize a Task ID.
- Keep visible names consistent with accessible names and stable across views. Use native controls and keyboard order. An icon may accompany text. Every target measures at least 44 × 44 CSS pixels. No hidden hover actions or drag-only operations.
- Meet WCAG 2.2 AA. Require at least 4.5:1 for ordinary text and 3:1 for control boundaries and focus. The pale divider is decorative. Focus must remain visible and unobscured. Reflow at zoom and honor reduced motion. Announce results politely and urgent errors once.
- Prefer ruled lists, documents and chronological logs. Avoid speech bubbles, gradients, glass, decorative metric cards and elevated stacks.

## Tokens

<!-- ds:tokens:start (generated by scripts/ds.mjs; edit tokens.json instead) -->

### Colour tokens

| Token | light | dark | Use |
| --- | --- | --- | --- |
| `background` | `#f4f6fa` | `#171717` | Workspace behind documents. |
| `surface` | `#ffffff` | `#212120` | Mail, controls, dialogs and records. |
| `subtle` | `#f0f3f8` | `#2b2b2a` | Table headers, quotations and disabled fills. |
| `foreground` | `#182237` | `#ecece9` | Headings, values and message text. |
| `muted` | `#506078` | `#b3b3ae` | Secondary text, dates and hints. |
| `border` | `#dbe1eb` | `#393937` | Nonessential separators only. |
| `border-control` | `#748199` | `#828280` | Field and interactive boundaries. |
| `primary` | `#274dcc` | `#4167cb` | Solid primary action. Pair with on-primary. |
| `primary-hover` | `#1938a3` | `#4e70cf` | Hovered primary action. |
| `on-primary` | `#ffffff` | `#ffffff` | Text on primary and primary-hover. |
| `accent` | `{primary}` | `#91b5f5` | Links, current location and unread labels. |
| `brand-mark` | `#274dcc` | `#274dcc` | Product symbol. Match the standalone cobalt SVG in both themes. |
| `sender-ink` | `{primary}` | `{muted}` | Initial in the mailbox list. |
| `sender-bg` | `{selection}` | `{subtle}` | Noninteractive sender background. |
| `selection` | `#e6edff` | `#2b333e` | Current location, hover and unread emphasis. |
| `focus` | `#6337c4` | `#a9caff` | Keyboard focus outside the control. |
| `pending` | `#805000` | `#e3bd7c` | Pending request. |
| `pending-bg` | `#fff1cf` | `#3b3121` | Pending field. |
| `accepted` | `#214ab8` | `#a6bfe5` | Accepted request. |
| `accepted-bg` | `#e7efff` | `#2b3747` | Accepted field. |
| `done` | `#465166` | `#c2c2bd` | Terminal outcome, including cancellation or failure. |
| `done-bg` | `#e9edf3` | `#363635` | Neutral Done field. |
| `hold` | `#6b369d` | `#d2bad9` | Mail awaiting correlation. |
| `hold-bg` | `#f5ecff` | `#382f3a` | Held mail notice. |
| `error` | `#ae2339` | `#f29d8d` | Failure, destructive action and invalid field. |
| `error-bg` | `#fff0f1` | `#402826` | Error notice. |
| `scrim` | `rgba(12,22,41,0.52)` | `rgba(0,0,0,0.72)` | Behind modal dialogs only. |

### Type styles

| Style | Family | Size / line | Weight | Use |
| --- | --- | --- | --- | --- |
| `.type-page` | `sans` | 1.625rem / 2.25rem | 700 | Page title. |
| `.type-section` | `sans` | 1.125rem / 1.75rem | 700 | Section or dialog title. |
| `.type-subject` | `sans` | 1rem / 1.5rem | 700 | Unread subject and event heading. |
| `.type-body` | `sans` | 1rem / 1.625rem | 400 | Message, query and editor. |
| `.type-label` | `sans` | 0.875rem / 1.25rem | 700 | Labels and actions. |
| `.type-row` | `sans` | 0.875rem / 1.375rem | 400 | Records and read subjects. |
| `.type-meta` | `sans` | 0.8125rem / 1.25rem | 400 | Supporting copy, dates and states. |
| `.type-id` | `mono` | 0.875rem / 1.375rem | 400 | Task IDs and protocol declarations. |
| `.type-wordmark` | `brand` | 1.25rem / 1.5rem | 650 | Product name in the workspace header. |
| `.type-wordmark-lg` | `brand` | 2rem / 2.5rem | 650 | Large lockup on the cover and brand sheet. |

### Spacing

| Token | Value | Use |
| --- | --- | --- |
| `--space-mark` | `4px` | Badge inset and related text. |
| `--space-inline` | `8px` | Icon to label or adjacent actions. |
| `--space-field` | `12px` | Control padding and row gaps. |
| `--space-block` | `16px` | Field groups and mobile gutter. |
| `--space-section` | `24px` | Sections and panel padding. |
| `--space-page` | `32px` | Wide layouts. |

### Radius

| Token | Value | Use |
| --- | --- | --- |
| `--radius-badge` | `5px` | Task state. |
| `--radius-control` | `8px` | Buttons, fields and alerts. |
| `--radius-panel` | `12px` | Document and dialog edges. |
| `--radius-round` | `50%` | Identity and event markers. |

### Sizes

| Token | Value | Use |
| --- | --- | --- |
| `--target` | `44px` | Minimum hit width and height. |
| `--glyph` | `18px` | Supporting icon. |
| `--identity` | `36px` | Sender mark. |
| `--menu` | `216px` | Maximum menu width. |
| `--workspace` | `1280px` | Maximum shell width. |
| `--dialog` | `480px` | Confirmation width. |
| `--editor` | `240px` | Minimum body height. |
| `--brand-compact` | `30px` | Compact header symbol. |
| `--brand-default` | `36px` | Default header symbol. |
| `--brand-large` | `56px` | Cover symbol. |
| `--brand-specimen` | `112px` | Enlarged symbol for inspecting cutouts. |
| `--brand-mobile-large` | `44px` | Cover symbol at phone widths. |
| `--brand-mobile-type` | `1.5rem` | Cover wordmark at phone widths. |

### Border

| Token | Value | Use |
| --- | --- | --- |
| `--divider-edge` | `1px solid var(--border)` | List and panel dividers. |
| `--field-edge` | `1px solid var(--border-control)` | Interactive outlines. |
| `--indicator` | `3px` | Selection and quote rules. |
| `--focus-ring` | `3px solid var(--focus)` | External keyboard ring. |
| `--focus-gap` | `3px` | Space around focused controls. |

<!-- ds:tokens:end -->
