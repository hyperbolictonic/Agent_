# Affordances

<!-- generated: node scripts/anti-slop/check-affordances.mjs --write -->

One row per interaction. A capability owns exactly one implementation.

| Capability    | Owner                                             | What it does                         |
| ------------- | ------------------------------------------------- | ------------------------------------ |
| `column.edge` | `renderer/src/components/shell/column-handle.tsx` | Resize a column and show or hide it. |

Declare one with `@affordance <capability> - <summary>` on the component that
implements the gesture. Find one before building one:
`node scripts/anti-slop/check-affordances.mjs --candidates`.
