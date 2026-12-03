import { useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { TerminalPaneMenu } from './terminal-pane-menu'
import type { PaneState } from './terminal-panes'
import { TerminalSplitButton } from './terminal-split-button'
import { TerminalToolbar } from './terminal-toolbar'
import { TerminalView } from './terminal-view'

/** Drag a tab onto a pane: highlight it while over, then move on drop. */
function dropProps(
  paneID: string,
  setOver: (over: boolean) => void,
  onMoveTab: (id: string, paneID: string) => void
): {
  onDragOver: React.DragEventHandler<HTMLElement>
  onDragLeave: React.DragEventHandler<HTMLElement>
  onDrop: React.DragEventHandler<HTMLElement>
} {
  return {
    onDragOver: (event) => {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      setOver(true)
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
    },
    onDrop: (event) => {
      event.preventDefault()
      setOver(false)
      const id = event.dataTransfer.getData('text/plain')
      if (id) onMoveTab(id, paneID)
    }
  }
}

/**
 * One split pane: its bar, drop target, and the screens of its tabs.
 * @primitive One pane inside the terminal panel; the panel owns the surface.
 */
export function TerminalPaneView({
  pane,
  index,
  panes,
  tabs,
  focused,
  focusID,
  focusOrigin,
  canSplit,
  spanClass,
  onFocusPane,
  onSplit,
  onMoveTab,
  onClosePane
}: {
  pane: PaneState
  index: number
  panes: PaneState[]
  tabs: TerminalTabInfo[]
  focused: boolean
  focusID: string | null
  focusOrigin: HTMLElement | null
  canSplit: boolean
  spanClass: string
  onFocusPane: (id: string) => void
  onSplit: () => void
  onMoveTab: (id: string, paneID: string) => void
  onClosePane: (id: string) => void
}): React.JSX.Element {
  const [over, setOver] = useState(false)
  const active = tabs.find((tab) => tab.id === pane.activeID) ?? null
  const title = active?.title ?? label('terminal.noTab')
  const split = panes.length > 1
  const paneActions = split ? (
    <>
      <TerminalSplitButton canSplit={canSplit} onSplit={onSplit} />
      <TerminalPaneMenu
        pane={pane}
        panes={panes}
        tabs={tabs}
        canSplit={canSplit}
        onSplit={onSplit}
        onMoveTab={onMoveTab}
        onClosePane={onClosePane}
      />
    </>
  ) : undefined

  return (
    <section
      id={`terminal-pane-${pane.id}`}
      aria-label={label('terminal.paneRegion', { number: index + 1, title })}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden',
        split && 'border',
        split && (focused ? 'border-foreground/60' : 'border-border/60'),
        over && 'ring-2 ring-foreground/60 ring-inset',
        spanClass
      )}
      onPointerDown={() => onFocusPane(pane.id)}
      onFocusCapture={() => onFocusPane(pane.id)}
      {...dropProps(pane.id, setOver, onMoveTab)}
    >
      {pane.tabs.map((tabID) => {
        const tab = tabs.find((item) => item.id === tabID)
        if (!tab) return null
        const selected = focused && tab.id === pane.activeID
        return (
          <div
            key={tab.id}
            role={selected ? 'tabpanel' : undefined}
            id={`terminal-panel-${tab.id}`}
            aria-labelledby={selected ? `terminal-tab-${tab.id}` : undefined}
            hidden={tab.id !== pane.activeID}
            className="min-h-0 flex-1"
          >
            <TerminalView
              id={tab.id}
              active={focused && tab.id === pane.activeID}
              focusOnActivate={tab.id === focusID}
              focusOrigin={tab.id === focusID ? focusOrigin : null}
              title={split ? title : undefined}
              paneActions={paneActions}
            />
          </div>
        )
      })}
      {active ? null : (
        <>
          {split ? <TerminalToolbar title={title} paneActions={paneActions} /> : null}
          <div className="flex min-h-0 flex-1 items-center justify-center p-3 text-[11px] text-muted-foreground">
            {label('terminal.noTab')}
          </div>
        </>
      )}
    </section>
  )
}
