# Bot Factory

A local-first desktop agent. Chat is the interface, OpenCode is the harness, and
shadcn/ui is the surface.

![Bot Factory running a shell tool with an approval](docs/app-screenshot.png)

## What works

- Electron + React + TypeScript + Tailwind v4 + shadcn/ui.
- Connects to the OpenCode service (discover or spawn) and reuses the existing
  provider credentials.
- Each bot gets an app-managed workspace under
  `app.getPath('userData')/bots/<id>/home`.
- Session list, create, rename, delete, and model/agent pickers.
- Streaming chat with markdown, reasoning traces, and tool traces.
- Tool output collapses into a trace and mirrors in the Activity pane.
- Approval prompts for `ask` permissions: Allow, Always, Deny, with recovery
  after a reload and auto-reject on interrupt.
- Workspace file list in the right pane.
- Pure reducer and event-normalizer tests with Vitest.

## Quick start

Requires Node 22+, npm, and an OpenCode installation with a configured provider.

```sh
npm install
npm run dev
```

## Scripts

| Script                     | Purpose                              |
| -------------------------- | ------------------------------------ |
| `npm run dev`              | Electron + Vite dev with HMR         |
| `npm run build`            | Typecheck + production build         |
| `npm run build:win`        | Windows installer                    |
| `npm test`                 | Vitest                               |
| `npm run typecheck`        | Main and renderer types              |
| `npm run lint`             | ESLint                               |
| `npm run index:components` | Regenerate `docs/COMPONENT_INDEX.md` |
| `npm run check:modularity` | Anti-slop size and class budgets     |
| `npm run check:imports`    | Import direction and cycles          |
| `npm run check:docs`       | Exported-symbol documentation        |
| `npm run check:dupes`      | Duplicate-code gate                  |

## Architecture

The main process owns the OpenCode lifecycle and the only SSE connection. The
preload exposes a narrow `window.api`. The renderer never sees OpenCode types or
HTTP.

- `src/main/opencode/` — port, supervisor, adapter, normalizers.
- `src/main/ipc/` — thin, zod-validated handlers.
- `src/main/computer/` — `ComputerProvider` seam; v1 is the workspace only.
- `src/shared/` — contracts, events, and types.
- `src/renderer/` — feature components and a Zustand store.

See `docs/PLAN.md` for the full plan and `docs/COMPONENT_INDEX.md` for the
generated component inventory.

## Design rules

Ports and adapters, one source of truth per state, a pure event reducer, thin
IPC, feature public surfaces, and no speculative abstraction. The anti-slop
gates enforce import direction, modularity, docs, duplicates, and encoding.

## Status

The v1 vertical slice is complete and the Windows installer builds: chat,
streaming, reasoning, tools, approvals, sessions, workspace files, and a
packaged app. The Hypagon Gateway adapter is next.
