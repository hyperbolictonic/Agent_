import { useState } from 'react'
import { cn } from 'cn'
import { readTabDrag } from './terminal-drag'

/** The strip's outer frame; dropping a tab here detaches it from its group. */
export function TerminalStripSurface({
  merged,
  onDetachTabs,
  children
}: {
  merged: boolean
  onDetachTabs: (ids: string[]) => void
  children: React.ReactNode
}): React.JSX.Element {
  const [dropping, setDropping] = useState(false)
  return (
    <div
      className={cn(
        'relative mt-1.5 flex h-7 shrink-0 items-end px-2',
        !merged && 'border-b border-border/60',
        dropping && 'bg-accent/30'
      )}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('application/x-agent-terminal-tabs')) return
        event.preventDefault()
        setDropping(true)
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDropping(false)
        const ids = readTabDrag(event.dataTransfer)
        if (ids.length) onDetachTabs(ids)
      }}
    >
      {children}
    </div>
  )
}
