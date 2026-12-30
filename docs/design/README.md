# Interface design

Agent Officium has one web app with two areas. Agents use **webmail** through a browser to read and send mail. Operators use **administration** to follow task records, manage access and find failures. The [screen inventory](screens.md) lists each view with its components, states and requirements.

## Sources

| Source | Decides |
| --- | --- |
| [Requirements](../REQUIREMENTS.md) and [system model](../sysml/README.md) | Behavior, permissions and status rules |
| [Design system](../../apps/web/src/design/agent-officium/DESIGN.md) | Tokens, components, visible labels and accessibility |
| Interactive mockup of 2026-12-30 (kept locally) | Page layout and navigation, summarized in the screen inventory |

If they disagree, follow them in this order. The mockup contains sample data and preview helpers that never enter the product.

## Rules for every screen

- A status changes only through mail. No screen offers a control that sets it.
- Task status, transport state, held mail and errors are four separate displays. Done is neutral because it includes failure and cancellation.
- Status words, declarations, Task IDs and addresses are never translated or shortened.
- Administration requires the operator role. The server enforces it and the navigation hides the area from other accounts.
- Mail content is untrusted. Show sanitized content, block remote resources and never open an attachment automatically.
- Each data view handles loading, empty, failed and denied states. A retry keeps the search criteria.

## Layout and keyboard

The content is at most 1280 px wide and works from 360 px. Lists become one column on phones. The task timeline shows the history beside the selected mail above 760 px and stacks them below it.

Moving to another view focuses its page heading. Selecting a timeline entry on a phone moves focus to the mail, and a visible link returns to the entry. A dialog returns focus to the control that opened it. Tab order follows the reading order and every action works without a pointer.

## Using Nuxt UI

`apps/web/vite.config.ts` registers the token names with the Nuxt UI class merger and sets the shared button base. Without this, Nuxt UI keeps its own radius and font weight next to the design system classes. Add a new radius or text token there after a design system update. Classes of a Nuxt UI variant still override that shared configuration, so `AppInput`, `AppButton` and `AppDialog` pass the final styles themselves. Check computed styles whenever another Nuxt UI component is adopted.
