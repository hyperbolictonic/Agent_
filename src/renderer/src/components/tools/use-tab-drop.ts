import { useState } from 'react'
import { readTabDrag } from './terminal-drag'

/** Where a tab drag hovers: before or after the target's midpoint. */
export type DropSide = 'before' | 'after' | null

/** The drag-over state and drop handlers for one tab. */
export interface TabDrop {
  side: DropSide
  handlers: {
    onDragOver: (event: React.DragEvent<HTMLElement>) => void
    onDragLeave: () => void
    onDrop: (event: React.DragEvent<HTMLElement>) => void
  }
}

/** Track a tab drag over one tab and report the dropped ids and side. */
export function useTabDrop(onDropTabs: (ids: string[], after: boolean) => void): TabDrop {
  const [side, setSide] = useState<DropSide>(null)
  return {
    side,
    handlers: {
      onDragOver: (event) => {
        if (!event.dataTransfer.types.includes('application/x-agent-terminal-tabs')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        const box = event.currentTarget.getBoundingClientRect()
        setSide(event.clientX < box.left + box.width / 2 ? 'before' : 'after')
      },
      onDragLeave: () => setSide(null),
      onDrop: (event) => {
        event.preventDefault()
        event.stopPropagation()
        const ids = readTabDrag(event.dataTransfer)
        const after = side === 'after'
        setSide(null)
        if (ids.length) onDropTabs(ids, after)
      }
    }
  }
}
