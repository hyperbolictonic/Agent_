import {
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import { label as labelText } from '../../../../shared/labels'
import { ResizeGrip } from '@/components/ui/resizable'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

function clampValue(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

function ColumnTab({
  side,
  collapsed,
  label,
  controlsId,
  top,
  onToggle
}: {
  side: 'left' | 'right'
  collapsed: boolean
  label: string
  controlsId: string
  top: number
  onToggle: () => void
}): React.JSX.Element {
  const Icon =
    side === 'right'
      ? collapsed
        ? PanelLeftOpenIcon
        : PanelLeftCloseIcon
      : collapsed
        ? PanelRightOpenIcon
        : PanelRightCloseIcon

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            aria-expanded={!collapsed}
            aria-controls={controlsId}
            style={{ top }}
            onClick={(event) => {
              event.stopPropagation()
              onToggle()
            }}
            className={cn(
              'pointer-events-auto absolute flex h-11 w-5 items-center justify-center border border-border/60 bg-background text-muted-foreground shadow-sm shadow-black/10 transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none active:bg-muted dark:shadow-black/30',
              side === 'right'
                ? '-right-2.5 rounded-r-md border-l-0'
                : '-left-2.5 rounded-l-md border-r-0'
            )}
          >
            <Icon className="size-3.5" />
          </button>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function ColumnSeparator({
  side,
  width,
  min,
  max,
  controlsId,
  label,
  onResize,
  onReset,
  onResizingChange
}: {
  side: 'left' | 'right'
  width: number
  min: number
  max: number
  controlsId: string
  label: string
  onResize: (width: number) => void
  onReset: () => void
  onResizingChange?: (resizing: boolean) => void
}): React.JSX.Element {
  const drag = useRef<{ x: number; width: number } | null>(null)
  const direction = side === 'right' ? 1 : -1

  useEffect(() => () => onResizingChange?.(false), [onResizingChange])

  const finish = (target: HTMLDivElement, pointerID: number): void => {
    drag.current = null
    onResizingChange?.(false)
    if (target.hasPointerCapture(pointerID)) target.releasePointerCapture(pointerID)
  }

  const nudge = (delta: number): void => {
    onResize(clampValue(width + delta * direction, min, max))
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={labelText('column.widthPixels', { width })}
      aria-controls={controlsId}
      tabIndex={0}
      className="pointer-events-auto absolute inset-y-0 left-0 w-full cursor-col-resize touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, width }
        onResizingChange?.(true)
      }}
      onPointerMove={(event) => {
        const start = drag.current
        if (!start) return
        if (event.buttons === 0) {
          finish(event.currentTarget, event.pointerId)
          return
        }
        const next = start.width + (event.clientX - start.x) * direction
        onResize(clampValue(next, min, max))
      }}
      onPointerUp={(event) => finish(event.currentTarget, event.pointerId)}
      onPointerCancel={(event) => finish(event.currentTarget, event.pointerId)}
      onLostPointerCapture={(event) => finish(event.currentTarget, event.pointerId)}
      onDoubleClick={() => onReset()}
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
          onResize(min)
        } else if (event.key === 'End') {
          event.preventDefault()
          onResize(max)
        }
      }}
    >
      <span
        data-slot="resize-line"
        className={cn(
          'absolute inset-y-0 w-px bg-border transition-colors group-hover/resize:bg-primary/70 group-focus-within/resize:bg-primary',
          side === 'right' ? 'left-0' : 'right-0'
        )}
      />
      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <ResizeGrip />
      </span>
    </div>
  )
}

/**
 * One shared edge for a column: drag to resize, tab to show or hide it.
 * @affordance column.edge - Resize a column and show or hide it.
 */
export function ColumnHandle({
  side,
  width,
  min,
  max,
  collapsed,
  controlsId,
  resizeLabel,
  tabLabel,
  tabTop = 112,
  style,
  className,
  onResize,
  onReset,
  onToggle,
  onResizingChange
}: {
  side: 'left' | 'right'
  width: number
  min: number
  max: number
  collapsed: boolean
  controlsId: string
  resizeLabel: string
  tabLabel: string
  /**
   * Where the tab sits down the edge. The default lines both outer columns up
   * below the navigation header, so their tabs read as one row of chrome.
   */
  tabTop?: number
  style?: React.CSSProperties
  className?: string
  onResize: (width: number) => void
  onReset: () => void
  onToggle: () => void
  onResizingChange?: (resizing: boolean) => void
}): React.JSX.Element {
  return (
    <div
      data-slot="column-handle"
      data-side={side}
      className={cn(
        'group/resize pointer-events-none fixed z-30 w-2.5 touch-none select-none transition-[left,right] duration-200 ease-linear',
        className
      )}
      style={{ top: 0, bottom: 0, ...style }}
    >
      {collapsed ? null : (
        <ColumnSeparator
          side={side}
          width={width}
          min={min}
          max={max}
          controlsId={controlsId}
          label={resizeLabel}
          onResize={onResize}
          onReset={onReset}
          onResizingChange={onResizingChange}
        />
      )}
      <ColumnTab
        side={side}
        collapsed={collapsed}
        label={tabLabel}
        controlsId={controlsId}
        top={tabTop}
        onToggle={onToggle}
      />
    </div>
  )
}
