import { createPortal } from 'react-dom'
import type { TerminalPreviewData } from './use-terminal-preview'

/** The floating scrollback peek under a hovered tab or group chip. */
export function TerminalTabPreview({
  preview
}: {
  preview: TerminalPreviewData
}): React.JSX.Element | null {
  const { target, text } = preview
  if (!target || !text) return null
  const width = Math.min(380, window.innerWidth - 16)
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-50 overflow-hidden rounded-md border border-border/70 bg-popover text-popover-foreground shadow-lg"
      style={{
        left: Math.max(8, Math.min(target.anchor.left, window.innerWidth - width - 8)),
        top: Math.min(target.anchor.bottom + 6, window.innerHeight - 140),
        width
      }}
    >
      <div className="truncate border-b border-border/60 px-2 py-1 text-[10px] text-muted-foreground">
        {target.title}
      </div>
      <pre className="max-h-32 overflow-hidden px-2 py-1.5 font-mono text-[10px] leading-[13px] whitespace-pre opacity-80">
        {text}
      </pre>
    </div>,
    document.body
  )
}
