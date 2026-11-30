import type { Chat } from '../../../../shared/chat-types'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { SidebarMenu } from '@/components/ui/sidebar'
import { ProjectGroup } from './project-group'
import { SessionRow } from './session-row'
import type { SessionTreeItem } from './session-tree'

/** Render the navigator rows: loose sessions and expandable project groups. */
export function SessionTreeList({
  items,
  chats,
  bots,
  activeSessionID,
  run,
  filtering,
  collapsed,
  onToggle,
  onSelect
}: {
  items: SessionTreeItem[]
  chats: Chat[]
  bots: Bot[]
  activeSessionID: string | null
  run: Record<string, string>
  filtering: boolean
  collapsed: Set<string>
  onToggle: (id: string) => void
  onSelect: (session: SessionSummary) => void
}): React.JSX.Element {
  const expanded = (id: string, holdsSelected: boolean): boolean =>
    filtering || holdsSelected || !collapsed.has(id)

  return (
    <div className="flex flex-col gap-0.5">
      {items.map((item) =>
        item.kind === 'session' ? (
          <SidebarMenu key={item.session.id}>
            <SessionRow
              session={item.session}
              bots={bots}
              active={item.session.id === activeSessionID}
              running={run[item.session.id] === 'running'}
              onSelect={() => onSelect(item.session)}
            />
          </SidebarMenu>
        ) : (
          <ProjectGroup
            key={item.project.id}
            project={item.project}
            sessions={item.sessions}
            chats={chats}
            bots={bots}
            activeSessionID={activeSessionID}
            run={run}
            open={expanded(
              item.project.id,
              item.sessions.some((session) => session.id === activeSessionID)
            )}
            onToggle={() => onToggle(item.project.id)}
            onSelect={onSelect}
          />
        )
      )}
    </div>
  )
}
