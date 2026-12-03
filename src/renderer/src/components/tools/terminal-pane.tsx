import { TerminalIcon } from 'lucide-react'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import { label } from '../../../../shared/labels'
import type { TerminalTarget } from '../../../../shared/terminal'
import { EmptyPane } from './empty-pane'
import { scopeKey, useTerminalWorkspace } from './use-terminal-workspace'
import { TerminalTabs } from './terminal-tabs'
import { TerminalView } from './terminal-view'

/**
 * The terminal tool: a tab strip over every shell of the active workspace and
 * their screens. Shells keep running while the panel is closed; the strip and
 * its selection come back exactly as they were.
 * @surface panel.terminal - Terminal tool panel for the active agent.
 */
export function TerminalPane(): React.JSX.Element {
  const target = useWorkspaceTarget()

  if (!target) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <TerminalIcon className="size-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">{label('terminal.noSession')}</p>
      </div>
    )
  }

  // A workspace owns its own tabs; remounting on a switch starts clean and
  // lets every in-flight promise from the old workspace die with it.
  return <TerminalWorkspace key={scopeKey(target)} target={target} />
}

function TerminalWorkspace({ target }: { target: TerminalTarget }): React.JSX.Element {
  const {
    tabs,
    activeID,
    focusID,
    focusOrigin,
    ready,
    error,
    tabFocus,
    newTerminal,
    select,
    create,
    close,
    rename
  } = useTerminalWorkspace(target)

  if (!ready) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <TerminalIcon className="size-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">{label('terminal.opening')}</p>
      </div>
    )
  }

  return (
    <div className="panel-column">
      <TerminalTabs
        tabs={tabs}
        activeID={activeID}
        focusRequest={tabFocus}
        onSelect={select}
        onCreate={create}
        onClose={close}
        onRename={rename}
      />
      {error ? (
        <div role="alert" className="border-b border-border/60 px-3 py-1">
          <HintText tone="danger">{error}</HintText>
        </div>
      ) : null}
      {tabs.length === 0 ? (
        <EmptyPane
          icon={<TerminalIcon />}
          title={label('terminal.emptyTitle')}
          description={label('terminal.emptyDetail')}
          action={
            <Button ref={newTerminal} size="sm" onClick={create}>
              {label('terminal.start')}
            </Button>
          }
        />
      ) : (
        tabs.map((tab) => (
          <div
            key={tab.id}
            role="tabpanel"
            id={`terminal-panel-${tab.id}`}
            aria-labelledby={`terminal-tab-${tab.id}`}
            hidden={tab.id !== activeID}
            className="min-h-0 flex-1"
          >
            <TerminalView
              id={tab.id}
              active={tab.id === activeID}
              focusOnActivate={tab.id === focusID}
              focusOrigin={tab.id === focusID ? focusOrigin : null}
            />
          </div>
        ))
      )}
    </div>
  )
}
