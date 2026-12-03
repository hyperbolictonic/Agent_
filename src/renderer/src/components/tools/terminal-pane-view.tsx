import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { GROUP_PANE_FRAME, groupColorStyle } from './terminal-group-colors'
import type { GroupColor, PaneState } from './terminal-groups'
import { TerminalView } from './terminal-view'

/**
 * One pane in the active group: the selected terminal's bar and screen.
 * @primitive One pane inside the terminal panel; the panel owns the surface.
 */
export function TerminalPaneView({
  pane,
  index,
  tabs,
  focused,
  bordered,
  focusID,
  focusOrigin,
  spanClass,
  groupColor,
  onFocusPane
}: {
  pane: PaneState
  index: number
  tabs: TerminalTabInfo[]
  focused: boolean
  bordered: boolean
  focusID: string | null
  focusOrigin: HTMLElement | null
  spanClass: string
  /** The active group's colour, framing the pane. */
  groupColor: GroupColor | null
  onFocusPane: (id: string) => void
}): React.JSX.Element {
  const active = tabs.find((tab) => tab.id === pane.activeID) ?? null
  const title = active?.title ?? label('terminal.noTab')
  const frame = groupColor
    ? focused
      ? GROUP_PANE_FRAME.focused
      : GROUP_PANE_FRAME.idle
    : focused
      ? 'border-foreground/60'
      : 'border-border/60'

  return (
    <section
      id={`terminal-pane-${pane.id}`}
      aria-label={label('terminal.paneRegion', { number: index + 1, title })}
      style={groupColor ? groupColorStyle(groupColor) : undefined}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none',
        bordered && 'border',
        bordered && frame,
        spanClass
      )}
      onPointerDown={() => onFocusPane(pane.id)}
      onFocusCapture={() => onFocusPane(pane.id)}
    >
      {active ? (
        <div
          role="tabpanel"
          id={`terminal-panel-${active.id}`}
          aria-labelledby={`terminal-tab-${active.id}`}
          className="min-h-0 flex-1"
        >
          <TerminalView
            id={active.id}
            active={focused}
            focusOnActivate={active.id === focusID}
            focusOrigin={active.id === focusID ? focusOrigin : null}
            title={title}
            compactTitle={bordered}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center p-3 text-[11px] text-muted-foreground">
          {label('terminal.noTab')}
        </div>
      )}
    </section>
  )
}
