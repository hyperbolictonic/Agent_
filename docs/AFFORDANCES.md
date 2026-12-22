# Affordances

<!-- generated: node scripts/anti-slop/check-affordances.mjs --write -->

One row per interaction. A capability owns exactly one implementation.

| Capability | Owner | What it does |
|---|---|---|
| `color.picker` | `renderer/src/components/common/color-picker.tsx` | Choose a colour from preset swatches or a hex value. |
| `column.edge` | `renderer/src/components/shell/column-handle.tsx` | Resize a column and show or hide it. |
| `session.tabs` | `renderer/src/components/shell/session-tabs.tsx` | Switch between a conversation and its threads. |
| `terminal.tabs` | `renderer/src/components/tools/terminal-tabs.tsx` | Switch, reorder and group the terminal's tabs. |

Declare one with `@affordance <capability> - <summary>` on the component that
implements the gesture. Find one before building one:
`node scripts/anti-slop/check-affordances.mjs --candidates`.
