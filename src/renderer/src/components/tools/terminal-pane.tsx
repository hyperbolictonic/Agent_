import { TerminalIcon } from 'lucide-react'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import { label } from '../../../../shared/labels'
import type { TerminalTarget } from '../../../../shared/terminal'
import { TerminalTabs } from './terminal-tabs'
import { TerminalWorkspaceContent } from './terminal-workspace-content'
import {
  scopeKey,
  useTerminalWorkspace,
  type TerminalWorkspaceState
} from './use-terminal-workspace'

function TerminalLoading(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <TerminalIcon className="size-5 text-muted-foreground" />
      <p className="text-xs text-muted-foreground">{label('terminal.opening')}</p>
    </div>
  )
}

/** The loaded terminal workspace: strip, empty state or active pane grid. */
function TerminalWorkspaceBody({
  terminal
}: {
  terminal: TerminalWorkspaceState
}): React.JSX.Element {
  const {
    tabs,
    groups,
    strip,
    expandedGroupID,
    activeID,
    selectedTabIDs,
    unreadIDs,
    tabFocus,
    panes
  } = terminal

  return (
    <div className="panel-column">
      <TerminalTabs
        tabs={tabs}
        groups={groups}
        strip={strip}
        expandedGroupID={expandedGroupID}
        activeID={activeID}
        selectedTabIDs={selectedTabIDs}
        unreadIDs={unreadIDs}
        focusRequest={tabFocus}
        merged={panes.length === 1}
        onSelectTab={terminal.selectTab}
        onSelectGroup={terminal.selectGroup}
        onCreateStandalone={terminal.createStandalone}
        onCreateChild={terminal.createChild}
        onCreateGroup={terminal.createGroup}
        onClose={terminal.close}
        onRenameTab={terminal.rename}
        onRenameGroup={terminal.renameGroup}
        onColorGroup={terminal.colorGroup}
        onDetachGroup={terminal.detachGroup}
        onCloseGroup={terminal.closeGroup}
        onDetachTab={terminal.detachTab}
        onDetachTabs={terminal.detachTabs}
        onAddToGroup={terminal.addToGroup}
        onGroupSelection={terminal.groupTabs}
        onDropTabs={terminal.dropTabs}
        onReorderGroup={terminal.reorder}
      />
      <TerminalWorkspaceContent
        tabs={tabs}
        panes={panes}
        focusedPaneID={terminal.focusedPaneID}
        focusID={terminal.focusID}
        focusOrigin={terminal.focusOrigin}
        error={terminal.error}
        buttonRef={terminal.newTerminal}
        emptyGroupName={
          terminal.activeGroup && panes.length === 0 ? terminal.activeGroup.name : null
        }
        groupColor={terminal.activeGroup?.color ?? null}
        onStart={terminal.createStandalone}
        onAddToGroup={() => terminal.createChild(terminal.activeGroup?.id)}
        onFocusPane={terminal.focusPane}
      />
    </div>
  )
}

/**
 * The terminal tool: a strip of group chips and terminals over the active
 * group's panes. Shells keep running while the panel is closed; the strip and
 * its groups come back exactly as they were.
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
  const terminal = useTerminalWorkspace(target)
  if (!terminal.ready) return <TerminalLoading />
  return <TerminalWorkspaceBody terminal={terminal} />
}
