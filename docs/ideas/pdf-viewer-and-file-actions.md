# Explorer: PDF viewer and file actions

## Scope and hierarchy

Extend the existing Explorer surface, `src/renderer/src/components/explorer/explorer-view.tsx`; do not add a new pane or dialog.

1. **File identity:** retain the viewer header's path and size.
2. **PDF content:** show one centered page, with its navigation and zoom toolbar immediately above it.
3. **OS actions:** place Open and Open file location in the header; also offer them on tree-row context menus.

## Feature A: PDF viewer

### Composition and layout

- Add a `pdf` kind in `src/renderer/src/lib/file-kind.ts`, matched case-insensitively by extension.
- Add `PdfView` in `src/renderer/src/components/viewer/pdf-view.tsx`, export it from `viewer/index.ts`, and separate document/render lifecycle into `usePdfDocument`. Use `fileUrl(target, path)` from `src/renderer/src/lib/file-url.ts`.
- In `explorer/file-viewer.tsx`, route PDFs directly to `PdfView` without `useFileRead` text decoding, binary notices, `SelectionQuote`, or the diff branch. A PDF selected from Changed still opens its PDF preview. Do not offer Rendered, Source, or Diff switches for PDFs, including changed PDFs.
- Retain Copy path and add the two OS buttons in the header. Existing text-only `FileActions` in `explorer/file-actions.tsx` are session prompts, not OS actions, and must not appear for PDFs.
- Give the PDF body its own `flex h-full min-h-0 flex-col` layout rather than nesting its scroller in the existing `pane-fill overflow-auto` body.

Use the existing `ImageView` treatment in `viewer/image-view.tsx` as the visual reference:

- Toolbar: `flex min-h-9 shrink-0 flex-wrap items-center gap-1 border-b border-border/60 px-2 py-1`. Group controls in this order: previous, next, **Page X of Y**, zoom out, zoom in, **Fit width**, percentage. Use a read-only page count.
- Buttons: `Button variant="ghost" size="icon-sm"` from `ui/button.tsx`, with `Tooltip` composition as in `explorer/file-actions.tsx`. Each is 28 × 28 px with the existing `rounded-[min(var(--radius-md),12px)]` radius. Use existing Lucide icons.
- Page and percentage: `text-xs tabular-nums text-muted-foreground`. The active Fit width button uses `aria-pressed` and the existing selected treatment `bg-muted text-foreground`; do not rely on color alone.
- Page area: `min-h-0 flex-1 overflow-auto bg-muted/20 p-4`. Center the canvas horizontally; allow vertical scrolling. Fit width subtracts both padding and scrollbar space, so there is no horizontal overflow.
- Keep the toolbar usable in narrow stacked and four-pane arrangements: wrap control groups, not individual icons; allow the body to shrink with `min-w-0 min-h-0`. Explicit zoom may horizontally scroll.

### Behavior and states

- Start at page 1, Fit width. Zoom buttons leave fit mode and change the displayed scale by 10 percentage points, bounded to 25%–400%. Fit width restores automatic sizing.
- Recompute fit width with a `ResizeObserver` on the actual page viewport, including when panels are resized or the layout switches.
- Render only the current page. Cancel and settle the previous PDF.js render before reusing its canvas; ignore cancellation as an error. Destroy the loading task, document, and page resources on file change/unmount. Prevent stale loads or renders from updating the new file.
- Size the canvas backing store using device pixel ratio while keeping CSS dimensions at the chosen zoom. Bound backing-store pixel area to prevent browser canvas limits or excessive memory use; if the requested resolution cannot be rendered safely, show the render error and retain zoom controls so the user can reduce scale.
- **Loading:** `HintText` in `p-3`, "Loading PDF…"; when total bytes are known, "Loading PDF… {percent}%". Expose progress politely without announcing every byte.
- **Page rendering:** keep the toolbar available; show "Rendering page…" in the page area until the current render completes.
- **Errors:** use `HintText tone="danger"` inside `p-3`, with `role="alert"` on its container. Use "Could not load PDF.", "This PDF is password-protected and cannot be previewed.", or "Could not render this page. Try a lower zoom." as applicable. A zero-byte or malformed file must produce the load error, not a blank canvas. Do not expose raw filesystem paths or stack traces.
- Disable page controls while the document is unavailable, Previous on page 1, Next on the last page, and zoom controls at their respective bounds. Pending loading and disabled states must remain understandable without color.
- Long file names truncate in the header with the full path in `title`; the canvas accessible name retains the full name.

### Keyboard and accessibility

- Give the PDF viewing region `tabIndex=0`, a visible `focus-visible:ring-2 focus-visible:ring-ring/50`, and an accessible name identifying the PDF.
- When that region itself owns focus, PageUp/Left/Up go to the previous page; PageDown/Right/Down go to the next; Home/End go to first/last. Do not intercept keys when a toolbar button or another control owns focus.
- Use a labeled toolbar, labeled icon buttons, and a polite live region for "Page {page} of {total}". Give the canvas an accessible name: "{name}, page {page} of {total}". A canvas name does not make PDF text selectable or readable by a screen reader; full text accessibility is outside this version.

### Protocol and packaging

- Add `.pdf: application/pdf` to `src/main/workspace-protocol.ts`.
- Add `agent-file:` to `connect-src` in `src/renderer/index.html`.
- Bundle the installed PDF.js worker as a local Vite/Electron asset and configure PDF.js to use it. Add `worker-src 'self'` to CSP for that approach; only add `blob:` if the actual packaged worker strategy requires it. Verify both development and packaged builds rather than relying on a CDN or widening `script-src`.
- Continue using existing range support; do not fetch the whole file into React state. Test large PDFs and confirm range requests work with the chosen PDF.js configuration.

## Feature B: Open and Open file location

### Placement and interaction

Create `FileOpenActions` for the viewer header, separate from existing session-prompt `FileActions`.

- Show **Open** and **Open file location** as ghost `icon-sm` buttons, with matching accessible names and tooltips. They remain available for a selected file regardless of PDF loading, file type, or diff mode.
- Wrap each existing `TreeRow` button in `ContextMenu`, `ContextMenuTrigger`, `ContextMenuContent`, `ContextMenuGroup`, `ContextMenuLabel`, and `ContextMenuItem` from `ui/context-menu.tsx`. Compose the trigger around the existing button without nesting buttons or replacing its click handler.
- Menu label is `entry.name`, truncated visually with the full name available to assistive technology. File rows offer **Open** and **Open file location**. Folder rows offer **Open file location** only. No unrelated actions.
- Right-click and menu actions do not select a file or toggle a folder. Normal left-click remains unchanged. Support the context-menu keyboard key / Shift+F10 and restore focus to the row when the menu closes.
- While an OS request is pending, disable both actions for that target; show a pending label such as "Opening…" where space permits. Do not change selection.

For failures, use the app's inline pattern: a `HintText tone="danger"` with `role="alert"` below the viewer header for header actions, or adjacent to the tree for tree actions. The tree error must name the affected item even if a different file is selected. Clear the error on the next attempt or target change.

### Contract and security

- Add typed `openWorkspaceFile` and `revealWorkspaceItem` methods to `DesktopApi` in `src/shared/api.ts`, forwarded by `src/preload/index.ts` to `workspace:openFile` and `workspace:revealItem`.
- Input is exactly one `{ botID, path }` or `{ chatID, path }`; validate this and a nonempty workspace-relative path in shared contracts. Add a metadata-only `workspace:fileInfo` / `workspaceFileInfo` contract for file size, returning size and type without file contents.
- Extend `FileCapability` in `src/main/computer/provider.ts` and `WorkspaceProvider` in `workspace-provider.ts`; resolve the workspace using the existing `workspaceFiles` flow in `src/main/ipc/handlers/workspace.ts`. Renderer never supplies or receives an absolute path.
- Resolve and validate the real workspace root and target, including symlinks, before any OS call. Reject traversal, absolute paths, missing paths, and targets resolving outside the workspace. Check the target type: Open accepts files only; reveal accepts files or directories. Apply equivalent real-path containment to `agent-file:` serving so PDF preview cannot bypass the same boundary.
- Call `shell.openPath` only in main, treating its nonempty returned error string as failure. For reveal, validate existence first, then call `shell.showItemInFolder`. This API has no reliable success result; report validation/synchronous failures, not a false guarantee that the OS selected the item.
- Windows/macOS generally reveal and select the item; Linux behavior depends on the file manager and may only open its containing folder. For a directory, reveal the directory entry in its parent where supported. Do not promise identical selection semantics.

## Labels to add to `app.config.json`

| Key | Value |
|---|---|
| `explorer.open` | Open |
| `explorer.openLocation` | Open file location |
| `explorer.opening` | Opening… |
| `explorer.openError` | Could not open {name}. |
| `explorer.revealError` | Could not open the location of {name}. |
| `explorer.pdf.toolbar` | PDF controls |
| `explorer.pdf.region` | PDF viewer: {name} |
| `explorer.pdf.previous` | Previous page |
| `explorer.pdf.next` | Next page |
| `explorer.pdf.pageCount` | Page {page} of {total} |
| `explorer.pdf.canvas` | {name}, page {page} of {total} |
| `explorer.pdf.zoomOut` | Zoom out |
| `explorer.pdf.zoomIn` | Zoom in |
| `explorer.pdf.fitWidth` | Fit width |
| `explorer.pdf.zoomPercent` | {percent}% |
| `explorer.pdf.loading` | Loading PDF… |
| `explorer.pdf.loadingProgress` | Loading PDF… {percent}% |
| `explorer.pdf.rendering` | Rendering page… |
| `explorer.pdf.loadError` | Could not load PDF. |
| `explorer.pdf.passwordError` | This PDF is password-protected and cannot be previewed. |
| `explorer.pdf.renderError` | Could not render this page. Try a lower zoom. |

## Verification checklist

- [ ] PDF first/last page, keyboard navigation, fit-width resize, explicit zoom and high-DPI sharpness work in wide, stacked, and narrow/four-pane layouts.
- [ ] Rapid page/file changes cancel old work; large, zero-byte, malformed, password-protected, missing, and deleted files show appropriate states without a crash or blank canvas.
- [ ] Changed PDFs still show preview and no mode switch; path, visible size, Copy path, Open, and Open file location remain available.
- [ ] Left-click tree behavior is unchanged; file and folder context menus contain only the specified actions; actions never change selection.
- [ ] Pending, disabled, hover, selected, focus, errors, long names, and light/dark themes are legible and keyboard accessible.
- [ ] Reject traversal, outside-workspace symlinks, invalid targets, directories passed to Open, and removed files in both bot and chat workspaces.
- [ ] Verify open/reveal behavior on Windows, macOS, and Linux; verify PDF worker, CSP, MIME, and range loading in development **and packaged** builds.
- [ ] Run the project's reuse/modularity gates and UI review before implementation is marked complete.

**Smallest acceptable version:** single-page canvas preview with the specified toolbar, states, keyboard and secure OS actions. Do not build continuous scrolling, annotations, search, thumbnails, text selection, password entry, or new dependencies.
