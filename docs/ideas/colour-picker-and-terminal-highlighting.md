# Colour picker and terminal highlighting

Implementation spec for a reusable colour picker, arbitrary group colours, a terminal palette choice, in-terminal find and clickable links.

## 1. `ColorPicker`: API, anatomy and states

### Placement and hierarchy

Create `src/renderer/src/components/common/color-picker.tsx` and export it from `common/index.ts`. This is a **primitive**, not a new surface: it belongs inside the existing group menu and avatar controls. Add an `@primitive` comment, not an `@surface` declaration; run `check:surfaces` to verify.

The eye should land on:

1. The selected swatch, identified by both a ring and a check mark.
2. The other preset swatches.
3. The native colour control and hex field.

### Controlled API

```ts
ColorPicker({
  value: string | null,
  onChange: (value: string | null) => void,
  presets: readonly string[],
  allowNone?: boolean,
  disabled?: boolean,
  ariaLabel: string
})
```

- `value` accepts CSS colour strings; `null` means transparent/no colour.
- Presets are caller-supplied. Custom output is canonical lowercase `#rrggbb`.
- `allowNone` defaults to false. When false, do not emit `null`; an absent or invalid incoming value displays no selected swatch.
- Compare hex values case-insensitively. Do not rewrite other valid CSS strings merely by rendering them.
- Use labelled `aria-pressed` buttons for swatches, with labels from the existing `label()` system. Do not use colour alone to indicate selection.

### Anatomy

- `role="group"` with the supplied accessible name.
- Presets: wrapping grid, `gap-2`; `size-7 rounded-full border border-border`, matching `background-swatches.tsx`.
- Selected: existing `ring-2 ring-ring ring-offset-2 ring-offset-background`, plus a small contrasting check icon. Focus-visible must remain visible independently of selection.
- `allowNone`: first swatch uses the existing checkerboard from `background-swatches.tsx`, labelled with the existing `agentAvatar.none`.
- Custom row is **inline**, beneath the grid: native `input type="color"` in a `size-7` circular control with the existing `PaletteIcon` treatment; adjacent hex text field `h-7 min-w-0 w-24 rounded-sm border border-input bg-background px-2 text-xs`.
- Hex input accepts exactly `#` plus six hexadecimal digits. Keep a local editing draft; commit on Enter or blur only when valid. Invalid input remains editable, sets `aria-invalid`, and shows `colorPicker.invalidHex` below it in `text-xs text-destructive`. Escape restores the last controlled value. Native colour selection emits immediately.
- If the controlled value is not a six-digit hex, initialize the native input with `#ffffff` without emitting a change; show the actual controlled value separately as needed. Never silently convert legacy tokens.
- Empty presets: show only the optional none control and custom row. Disabled: disable all controls and apply `disabled:opacity-50`; no callbacks. No loading state is required.

### Dropdown behaviour

In `terminal-group-tab.tsx`, place the picker as normal interactive content under `DropdownMenuLabel`, **not** inside a `DropdownMenuItem` or radio item. Swatch clicks must not close the popup. Prevent menu typeahead/navigation from consuming keystrokes originating in the hex input while allowing normal text editing, Tab and Escape. Verify the Base UI popup's focus handling: keyboard users must reach every picker control and then the remaining menu actions. Escape from the input first reverts an invalid draft; otherwise it closes the menu and restores focus to its trigger. Opening the OS dialog must not discard the menu or input state.

## 2. Group menu integration

### Picker and persistence

In `terminal-group-tab.tsx`, replace the colour radio list with `ColorPicker` using `AGENT_BACKGROUND_COLORS` from `src/renderer/src/lib/agent-icons.ts`; reuse `terminal.changeColor` as the visible heading and accessible group name. Keep the menu's `w-48` unless testing shows the preset grid needs `w-52`.

In `terminal-groups.ts`, change `GroupColor` to `string`; keep the four existing chart names as supported legacy values. New groups use the least-used colour from `AGENT_BACKGROUND_COLORS`; tie-break in palette order. Existing saved values must not be migrated or lost. Treat an empty or invalid stored colour as a neutral fallback, not as a CSS variable injection.

### Tint mapping

Replace lookup records in `terminal-group-colors.ts` with shared static classes and a resolver:

- Map legacy `chart-1`, `chart-2`, `chart-3`, `chart-5` to `var(--chart-1)`, etc.
- For other strings, validate as a CSS colour before assigning `--group-color`; fall back to `var(--border)` for invalid/empty values.
- Put `--group-color` on each relevant group root: `terminal-group-tab.tsx`, `terminal-tab.tsx`, `terminal-pane-view.tsx`. Do not assume CSS inheritance across sibling panes.
- Use static class names or CSS rules, not dynamically assembled Tailwind colour classes:
  - Child tab idle: border `color-mix(in oklab, var(--group-color) 30%, transparent)`; wash 10%, hover 15%.
  - Child tab active: border 60%, wash 20%.
  - Collapsed chip: border 40%, wash 12%, hover 18%; expanded chip remains `bg-background border-border/70` as today. Dot uses `var(--group-color)`.
  - Pane frame: idle border 25%; focused border 70% and `0 0 14px -6px var(--group-color)` glow.
- Preserve existing name, count, selected state and focus indicators; colour is supplementary. Preserve `motion-reduce:transition-none`.

## 3. Avatar integration

Refactor `BackgroundSwatches` to render `ColorPicker` with the same `value`, `onChange`, `AGENT_BACKGROUND_COLORS`, and `allowNone`. Keep existing `agentAvatar.none`, `agentAvatar.useColor`, and `agentAvatar.custom` accessible wording where applicable. The transparent swatch continues to emit `null`; presets and native custom picks continue to emit six-digit hex values. Do not create a second swatch implementation or change avatar persistence semantics.

## 4. Terminal palette setting

### Surface and control

Add a **Terminal** section in `general-settings.tsx`, after Agents and before Connection, using its existing `Section` and `Note` patterns. Use `EnumSelect` from `common/enum-select.tsx`, size `sm`, labelled **Terminal colours**:

- `pastel` — **Pastel**; default and exactly the existing `terminalTheme()` palette.
- `vivid` — **Vivid**; a higher-contrast ANSI palette.

Below the select, show a compact `flex flex-wrap gap-1` preview of the eight normal ANSI colours, each `size-4 rounded-sm border border-border`, on `bg-background`. Label the preview as a group; expose the palette name in text so it is not understood by colour alone. Preview must use the same palette data as xterm.

For vivid, define explicit light/dark ANSI constants in `terminal-theme.ts`; retain existing theme-derived background, foreground, cursor and selection. Use conventional ANSI hues only, not new application chrome accents.

`terminalTheme(palette)` is implemented in `terminal-theme.ts` and exported with `ANSI_PALETTES` (`pastel`/`vivid`, dark/light) and `ansiSwatches(palette)` for the preview. Existing settings plumbing already carries `terminalPalette` through `Settings`, IPC, preload and the app store.

Apply the palette to every existing `TerminalScreen` via `term.options.theme`, without destroying xterm or restarting the PTY. Also recompute on light/dark theme changes. New terminals start with the current setting. On write failure retain/revert the previous selection and show an error; do not imply persistence succeeded.

## 5. Find bar

### Placement and hierarchy

Put the bar **inside the active terminal's toolbar**, not as an overlay on terminal content. Add a find icon action using the existing `Button variant="ghost" size="icon-xs"` pattern in `terminal-toolbar.tsx`. When open:

- Keep the existing `h-7` toolbar height and add a second `h-7` row immediately beneath it, within the same toolbar container. This preserves controls and gives the find input usable width even in a four-pane grid.
- First row retains title and path with `min-w-0` and truncation; retain the full title/path tooltip. Do not let either force horizontal overflow.
- Second row: `flex min-w-0 items-center gap-1 border-t border-border/60 px-2`; input `h-6 min-w-0 flex-1 rounded-sm border border-input bg-background px-1.5 text-xs`, count in `text-[10px] tabular-nums text-muted-foreground`, then previous, next and close `icon-xs` buttons.
- At very narrow widths, the input flexes first; never hide the count or controls. The extra row reduces that pane's terminal height; existing `ResizeObserver`/`FitAddon` refits it. Other panes retain their own layout and find state.

### Search and keyboard

Use `@xterm/addon-search` in `terminal-screen.ts`, one addon per terminal, disposed with the terminal. Expose search actions and result-count updates through `useTerminalScreen`; do not remount the terminal.

- Ctrl+F / Cmd+F when focus is inside the active terminal pane opens its bar and focuses/selects the query. Do not intercept shortcuts in chat or other panes.
- Enter finds next; Shift+Enter finds previous; buttons do the same. Wrap at the ends.
- Escape closes the bar, clears decorations, and returns focus to that shell only if the pane still exists and remains active. Closing due to pane removal or changing focus elsewhere must not steal focus.
- Empty query: count blank, navigation disabled, no decorations.
- Query with results: display `{current} of {total}` and announce changes politely. Use addon result events rather than guessing a count.
- No results: show **No matches**, disable navigation, and use text plus `aria-invalid` or an associated status — not colour alone.
- Highlight all matches with a subdued token-derived colour and the current match with a visibly stronger token-derived background/border; use xterm search decoration options and resolve CSS tokens to canvas-compatible colours. `terminalSearchColors()` is exported from `terminal-theme.ts` for this.
- Opening/error: find is disabled until a screen exists. An exited shell remains searchable while its scrollback is visible. Closing/restarting clears stale counts; closing a pane disposes listeners and decorations.
- `focusIfRequested` and restart focus logic must not move focus out of an open find input.

## 6. Web links

Load `@xterm/addon-web-links` in `terminal-screen.ts`. Recognize and open **only parsed `http:` and `https:` URLs**. Validate again in the main process before calling Electron `shell.openExternal`; use the preload method `window.api.openExternal(url)` (`app:openExternal` handler validates the protocol) rather than exposing unrestricted shell access. Reject malformed URLs and all other schemes without navigation.

Use xterm's link hover underline and pointer cursor; on activation retain a visible pressed/focus response using existing foreground/primary tokens rather than a new accent. Do not interfere with terminal text selection or keyboard shortcuts. Dispose the addon/listeners with the screen.

## 7. New label keys

Add these flat keys under `labels` in `app.config.json`; reuse existing avatar and terminal labels where noted.

```json
{
  "colorPicker.presets": "Preset colours",
  "colorPicker.useColor": "Use colour {color}",
  "colorPicker.custom": "Choose a custom colour",
  "colorPicker.hex": "Hex colour",
  "colorPicker.invalidHex": "Enter a six-digit hex colour, for example #12abef.",
  "settings.general.terminal": "Terminal",
  "settings.general.terminalColours": "Terminal colours",
  "settings.general.terminalColoursDetail": "Choose how ANSI colours appear in terminal output.",
  "settings.general.terminalPalettePastel": "Pastel",
  "settings.general.terminalPaletteVivid": "Vivid",
  "settings.general.terminalPalettePreview": "{palette} ANSI colour preview",
  "settings.general.terminalPaletteError": "Could not save terminal colours.",
  "terminal.find": "Find in terminal",
  "terminal.findInput": "Find in terminal output",
  "terminal.findPrevious": "Previous match",
  "terminal.findNext": "Next match",
  "terminal.findClose": "Close terminal find",
  "terminal.findCount": "{current} of {total}",
  "terminal.findNone": "No matches"
}
```

## 8. Verification checklist

- Picker: preset, none, native and typed custom selection; uppercase hex normalization; invalid/empty draft; disabled and empty-presets states; keyboard, focus ring and screen-reader labels.
- Group menu: swatch and typing do not dismiss or lose keystrokes; Tab, Escape, native dialog and remaining menu actions work. Test existing legacy tokens, arbitrary valid CSS colours, invalid/empty saved values, persistence, and least-used new-group colour.
- Avatar: transparent, preset and custom choices retain existing behaviour and survive reopening.
- Group chrome: chip, child tabs and focused/unfocused pane frames use the same colour in both themes; name and selection remain understandable without colour.
- Palette: old settings default to pastel; setting persists across restart; write failure is visible; open terminals update without PTY restart; light/dark switching updates both preview and terminal.
- Find: shortcut scope, Enter/Shift+Enter, wrap, empty/no-results/count, distinct current match, focus return, long titles and paths, four-pane grid, inactive pane, exited/restarted/closed shell, and live output changes.
- Links: valid HTTP/HTTPS open externally; malformed and non-web schemes are rejected in both renderer and main; selection and hover remain usable.
- Run project reuse/surface gates, IPC checks, typecheck, lint and relevant tests.

**Smallest acceptable version:** the shared picker in both existing contexts, persistent live palette selection with preview, per-terminal find with accurate count and focus handling, and validated HTTP/HTTPS links. No new picker surface, palette editor, regex search, global search, or new assets.
