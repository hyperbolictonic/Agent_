import { HintText } from '@/components/common'
import { TerminalFindBar } from './terminal-find-bar'
import { useTerminalScreen } from './terminal-screen'
import { TerminalExitBanner } from './terminal-exit-banner'
import { TerminalToolbar } from './terminal-toolbar'
import { TerminalCwdHint } from './terminal-cwd-hint'
import { useTerminalFind } from './use-terminal-find'
import { useTerminalPath } from './use-terminal-path'
import { useCwdHint } from './use-cwd-hint'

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
  compactTitle = false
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
  /** The session name shown in the bar. */
  title?: string
  /** True in a split grid, where the title must leave room for the path. */
  compactTitle?: boolean
}): React.JSX.Element {
  const {
    container,
    session,
    status,
    exitCode,
    error,
    copy,
    paste,
    clear,
    restart,
    findResult,
    findRequest,
    search,
    clearFind,
    focusShell
  } = useTerminalScreen({ id, active, focusOnActivate, focusOrigin })
  const cwdHint = useCwdHint(session?.cwd)
  const [showCwd, setShowCwd] = useTerminalPath(id)
  const find = useTerminalFind({
    request: findRequest,
    result: findResult,
    session,
    ready: status === 'ready' || status === 'exited',
    search,
    clear: clearFind,
    focusShell
  })

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TerminalToolbar
        cwd={session?.cwd}
        title={title}
        compactTitle={compactTitle}
        showCwd={showCwd}
        onToggleCwd={() => setShowCwd(!showCwd)}
        controls={{ onCopy: copy, onPaste: paste, onClear: clear, onRestart: restart }}
        find={{
          open: find.open,
          disabled: !find.ready,
          onToggle: find.toggle,
          bar: <TerminalFindBar find={find} />
        }}
      />
      <div className="relative min-h-0 flex-1" {...cwdHint.handlers}>
        <div ref={container} className="absolute inset-0 p-2" />
        <TerminalCwdHint cwd={session?.cwd} point={cwdHint.point} />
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
