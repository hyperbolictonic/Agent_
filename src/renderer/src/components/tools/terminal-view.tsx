import type { ReactNode } from 'react'
import { HintText } from '@/components/common'
import { useTerminalScreen } from './terminal-screen'
import { TerminalExitBanner } from './terminal-exit-banner'
import { TerminalToolbar } from './terminal-toolbar'

/**
 * One tab's shell: the xterm screen, its bar, and the exit banner. It attaches
 * on mount and detaches on unmount; main keeps the shell alive and replays its
 * scrollback when the tab comes back.
 * @primitive One terminal tab's screen; the terminal panel owns the surface.
 */
export function TerminalView({
  id,
  active,
  focusOnActivate = true,
  focusOrigin = null,
  title,
  paneActions
}: {
  id: string
  active: boolean
  /**
   * False when the tab was selected with the mouse or the keyboard: focus
   * stays on the strip. Creation and reopening still focus the shell.
   */
  focusOnActivate?: boolean
  /** Who had focus when this screen was requested; null captures at mount. */
  focusOrigin?: HTMLElement | null
  /** The pane's session name; omitted when the shared tab already names it. */
  title?: string
  /** Split and pane-menu controls for this pane, when split. */
  paneActions?: ReactNode
}): React.JSX.Element {
  const { container, session, status, exitCode, error, copy, paste, clear, restart } =
    useTerminalScreen({ id, active, focusOnActivate, focusOrigin })

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TerminalToolbar
        cwd={session?.cwd}
        title={title}
        paneActions={paneActions}
        controls={{ onCopy: copy, onPaste: paste, onClear: clear, onRestart: restart }}
      />
      <div className="relative min-h-0 flex-1">
        <div ref={container} className="absolute inset-0 p-2" />
        {status === 'error' && error ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background p-6">
            <HintText tone="danger">{error}</HintText>
          </div>
        ) : null}
        {status === 'exited' ? <TerminalExitBanner code={exitCode} onRestart={restart} /> : null}
      </div>
    </div>
  )
}
