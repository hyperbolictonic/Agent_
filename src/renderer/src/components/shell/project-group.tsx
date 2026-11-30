import { ChevronRightIcon, FolderIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { Bot, SessionSummary } from '../../../../shared/types'
import { HintText } from '@/components/common'
import { SidebarMenu } from '@/components/ui/sidebar'
import { SessionRow } from './session-row'

/** A project folder with its sessions nested like a file tree. */
export function ProjectGroup({
  project,
  sessions,
  chats,
  bots,
  activeSessionID,
  run,
  open,
  onToggle,
  onSelect
}: {
  project: Project
  sessions: SessionSummary[]
  chats: Chat[]
  bots: Bot[]
  activeSessionID: string | null
  run: Record<string, string>
  open: boolean
  onToggle: () => void
  onSelect: (session: SessionSummary) => void
}): React.JSX.Element {
  const running = sessions.some((session) => run[session.id] === 'running')
  const selected = sessions.some((session) => session.id === activeSessionID)

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50',
          selected && 'bg-muted/40'
        )}
      >
        <ChevronRightIcon
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-90'
          )}
        />
        <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">{project.name}</span>
        {running ? (
          <span
            aria-label={label('sessions.running')}
            title={label('sessions.running')}
            className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary"
          />
        ) : null}
        <span className="shrink-0 text-[10px] text-muted-foreground">{sessions.length}</span>
      </button>
      {open ? (
        sessions.length > 0 ? (
          <div className="ms-4 border-s border-border/60 ps-1">
            <SidebarMenu>
              {sessions.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  bots={bots}
                  active={session.id === activeSessionID}
                  running={run[session.id] === 'running'}
                  detail={chats.find((chat) => chat.sessionID === session.id)?.projectTeamName}
                  onSelect={() => onSelect(session)}
                />
              ))}
            </SidebarMenu>
          </div>
        ) : (
          <HintText className="ms-8 p-1 text-[11px]">{label('projects.sessions.empty')}</HintText>
        )
      ) : null}
    </div>
  )
}
