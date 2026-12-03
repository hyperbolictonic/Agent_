import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { label } from '../../../../shared/labels'
import { MAX_GROUP_TABS, type TabGroup } from './terminal-groups'

/** The menu items a tab or a selection of tabs can act on. */
export function TerminalTabMenu({
  title,
  selection,
  groups,
  ownerID,
  onOpen,
  onDetach,
  onAddToGroup,
  onGroupSelection,
  onClose,
  children
}: {
  /** The tab under the pointer, used for the label and the open behaviour. */
  title: string
  /** Every terminal the action applies to; includes the tab under the pointer. */
  selection: string[]
  groups: TabGroup[]
  ownerID: string | null
  onOpen: () => void
  onDetach: (ids: string[]) => void
  onAddToGroup: (ids: string[], groupID: string) => void
  onGroupSelection: (ids: string[]) => void
  onClose: (id: string) => void
  children: React.ReactNode
}): React.JSX.Element {
  const many = selection.length > 1
  const tooMany = selection.length > MAX_GROUP_TABS
  return (
    <ContextMenu onOpenChange={(open) => (open ? onOpen() : undefined)}>
      <ContextMenuTrigger className="contents">{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuGroup>
          <ContextMenuLabel>
            {many ? label('terminal.selectedTabs', { count: selection.length }) : title}
          </ContextMenuLabel>
        </ContextMenuGroup>
        <ContextMenuSeparator />
        {ownerID ? (
          <ContextMenuItem onClick={() => onDetach(selection)}>
            {label('terminal.detachTab')}
          </ContextMenuItem>
        ) : null}
        <ContextMenuSub>
          <ContextMenuSubTrigger>{label('terminal.addToGroup')}</ContextMenuSubTrigger>
          <ContextMenuSubContent>
            {groups.map((group) => {
              const additions = selection.filter((id) => !group.tabs.includes(id)).length
              return (
                <ContextMenuItem
                  key={group.id}
                  disabled={group.id === ownerID || group.tabs.length + additions > MAX_GROUP_TABS}
                  onClick={() => onAddToGroup(selection, group.id)}
                >
                  {group.name}
                </ContextMenuItem>
              )
            })}
            {groups.length ? <ContextMenuSeparator /> : null}
            <ContextMenuItem
              disabled={tooMany}
              title={tooMany ? label('terminal.groupFull') : undefined}
              onClick={() => onGroupSelection(selection)}
            >
              {label('terminal.newGroup')}
            </ContextMenuItem>
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onClick={() => selection.forEach(onClose)}>
          {many
            ? label('terminal.closeSelected', { count: selection.length })
            : label('terminal.closeTab', { title })}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
