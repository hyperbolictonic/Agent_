import { createPortal } from 'react-dom'
import type { CwdHintPoint } from './use-cwd-hint'

/** The floating path hint; portalled so the terminal cannot clip it. */
export function TerminalCwdHint({
  cwd,
  point
}: {
  cwd?: string
  point: CwdHintPoint | null
}): React.JSX.Element | null {
  if (!cwd || !point) return null
  const width = Math.min(360, window.innerWidth - 16)
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 rounded-md bg-foreground px-3 py-1.5 text-xs text-background shadow-md"
      style={{
        left: Math.max(8, Math.min(point.x + 14, window.innerWidth - width - 8)),
        top: Math.min(point.y + 18, window.innerHeight - 52),
        maxWidth: width
      }}
    >
      <span className="block break-all">{cwd}</span>
    </div>,
    document.body
  )
}
