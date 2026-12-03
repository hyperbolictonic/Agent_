import { TerminalIcon } from 'lucide-react'
import type { RefObject } from 'react'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { EmptyPane } from './empty-pane'
import type { PaneState } from './terminal-panes'
import { TerminalPaneArea } from './terminal-pane-area'

/** The inline failure bar above the panes. */
function TerminalAlert({ error }: { error: string }): React.JSX.Element {
  return (
    <div role="alert" className="border-b border-border/60 px-3 py-1">
      <HintText tone="danger">{error}</HintText>
    </div>
  )
}

/** The empty state with its start button. */
export function TerminalEmpty({
  buttonRef,
  onStart
}: {
  buttonRef: RefObject<HTMLButtonElement | null>
  onStart: () => void
}): React.JSX.Element {
  return (
    <EmptyPane
      icon={<TerminalIcon />}
      title={label('terminal.emptyTitle')}
      description={label('terminal.emptyDetail')}
      action={
        <Button ref={buttonRef} size="sm" onClick={onStart}>
          {label('terminal.start')}
        </Button>
      }
    />
  )
}

/** The alert and the empty state or active pane grid under the strip. */
export function TerminalWorkspaceContent({
  tabs,
  panes,
  focusedPaneID,
  focusID,
  focusOrigin,
  error,
  buttonRef,
  onStart,
  onFocusPane
}: {
  tabs: TerminalTabInfo[]
  panes: PaneState[]
  focusedPaneID: string | null
  focusID: string | null
  focusOrigin: HTMLElement | null
  error: string | null
  buttonRef: RefObject<HTMLButtonElement | null>
  onStart: () => void
  onFocusPane: (id: string) => void
}): React.JSX.Element {
  return (
    <>
      {error ? <TerminalAlert error={error} /> : null}
      {tabs.length === 0 ? (
        <TerminalEmpty buttonRef={buttonRef} onStart={onStart} />
      ) : (
        <TerminalPaneArea
          panes={panes}
          tabs={tabs}
          focusedPaneID={focusedPaneID}
          focusID={focusID}
          focusOrigin={focusOrigin}
          onFocusPane={onFocusPane}
        />
      )}
    </>
  )
}
