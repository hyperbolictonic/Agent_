import { cn } from 'cn'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { TerminalPaneView } from './terminal-pane-view'
import type { PaneState } from './terminal-panes'
import { paneSpanClass, usePaneGrid } from './use-pane-grid'

/** The measured pane grid for the active group. */
export function TerminalPaneArea({
  panes,
  tabs,
  focusedPaneID,
  focusID,
  focusOrigin,
  onFocusPane
}: {
  panes: PaneState[]
  tabs: TerminalTabInfo[]
  focusedPaneID: string | null
  focusID: string | null
  focusOrigin: HTMLElement | null
  onFocusPane: (id: string) => void
}): React.JSX.Element {
  const { ref: gridRef, width, className } = usePaneGrid(panes.length)

  return (
    <div
      ref={gridRef}
      id="terminal-pane-area"
      className={cn('grid min-h-0 flex-1 gap-1 overflow-y-auto', className)}
    >
      {panes.map((pane, index) => (
        <TerminalPaneView
          key={pane.id}
          pane={pane}
          index={index}
          tabs={tabs}
          focused={pane.id === focusedPaneID}
          bordered={panes.length > 1}
          focusID={focusID}
          focusOrigin={focusOrigin}
          spanClass={paneSpanClass(index, panes.length, width)}
          onFocusPane={onFocusPane}
        />
      ))}
    </div>
  )
}
