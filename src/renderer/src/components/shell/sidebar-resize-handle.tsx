import { useRef } from 'react'
import { label } from '../../../../shared/labels'
import { useSidebar } from '@/components/ui/sidebar'
import {
  clampSidebarWidth,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN
} from '@/lib/sidebar-width'
import { useLayoutStore } from '@/stores/layout-store'

/** Drag the sidebar's right edge to resize it. Double-click restores the default. */
export function SidebarResizeHandle(): React.JSX.Element | null {
  const { state } = useSidebar()
  const width = useLayoutStore((store) => store.sidebarWidth)
  const setWidth = useLayoutStore((store) => store.setSidebarWidth)
  const setResizing = useLayoutStore((store) => store.setSidebarResizing)
  const drag = useRef<{ x: number; width: number } | null>(null)

  if (state === 'collapsed') return null

  const finish = (target: HTMLDivElement, pointerID: number): void => {
    drag.current = null
    setResizing(false)
    if (target.hasPointerCapture(pointerID)) target.releasePointerCapture(pointerID)
  }

  const nudge = (delta: number): void => setWidth(useLayoutStore.getState().sidebarWidth + delta)

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label('nav.resize')}
      aria-valuenow={width}
      aria-valuemin={SIDEBAR_WIDTH_MIN}
      aria-valuemax={SIDEBAR_WIDTH_MAX}
      tabIndex={0}
      className="group fixed inset-y-0 z-30 hidden w-2.5 cursor-col-resize touch-none outline-none md:block"
      style={{ left: `calc(var(--nav-width) + ${width}px - 0.3125rem)` }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, width }
        setResizing(true)
      }}
      onPointerMove={(event) => {
        const start = drag.current
        if (!start) return
        setWidth(clampSidebarWidth(start.width + event.clientX - start.x))
      }}
      onPointerUp={(event) => finish(event.currentTarget, event.pointerId)}
      onPointerCancel={(event) => finish(event.currentTarget, event.pointerId)}
      onDoubleClick={() => setWidth(SIDEBAR_WIDTH_DEFAULT)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 32 : 16
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          nudge(-step)
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          nudge(step)
        } else if (event.key === 'Home') {
          event.preventDefault()
          setWidth(SIDEBAR_WIDTH_MIN)
        } else if (event.key === 'End') {
          event.preventDefault()
          setWidth(SIDEBAR_WIDTH_MAX)
        }
      }}
    >
      <span className="mx-auto block h-full w-px bg-border transition-colors group-hover:bg-primary/70 group-focus-visible:bg-primary" />
      <span className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
    </div>
  )
}
