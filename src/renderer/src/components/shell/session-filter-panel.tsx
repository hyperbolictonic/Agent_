import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { AgentOption, Bot } from '../../../../shared/types'
import type { Project } from '../../../../shared/project-types'
import type { SessionFacets, SessionStatusFilter } from '@/stores/app-state'
import { agentIconFor } from '@/lib/agent-icons'
import { Button } from '@/components/ui/button'
import { AgentAvatar, OPEN_CODE_COLOR } from '@/components/shell/agent-avatar'
import { botFilter, NO_PROJECT, openCodeFilter } from './session-filter'

const STATUSES: SessionStatusFilter[] = ['all', 'running', 'attention', 'unread']

const STATUS_LABELS = {
  all: 'sessions.filters.any',
  running: 'sessions.filters.running',
  attention: 'sessions.filters.attention',
  unread: 'sessions.filters.unread'
} as const

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

function Chip({
  active,
  onClick,
  children
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-7 rounded-full px-2.5 font-normal',
        active && 'border-foreground/30 bg-muted text-foreground'
      )}
    >
      {children}
    </Button>
  )
}

function Facet({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-muted-foreground">{title}</span>
      <div className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">{children}</div>
    </div>
  )
}

function ProjectFacet({
  projects,
  selected,
  onChange
}: {
  projects: Project[]
  selected: string[]
  onChange: (projects: string[]) => void
}): React.JSX.Element {
  return (
    <Facet title={label('sessions.filters.projects')}>
      <Chip active={selected.length === 0} onClick={() => onChange([])}>
        {label('sessions.filters.allProjects')}
      </Chip>
      <Chip
        active={selected.includes(NO_PROJECT)}
        onClick={() => onChange(toggle(selected, NO_PROJECT))}
      >
        {label('sessions.projectFilter.none')}
      </Chip>
      {projects.map((project) => (
        <Chip
          key={project.id}
          active={selected.includes(project.id)}
          onClick={() => onChange(toggle(selected, project.id))}
        >
          <span className="max-w-40 truncate">{project.name}</span>
        </Chip>
      ))}
    </Facet>
  )
}

function AgentFacet({
  bots,
  agents,
  showOpenCodeAgents,
  selected,
  onChange
}: {
  bots: Bot[]
  agents: AgentOption[]
  showOpenCodeAgents: boolean
  selected: string[]
  onChange: (agents: string[]) => void
}): React.JSX.Element {
  return (
    <Facet title={label('sessions.filters.agents')}>
      <Chip active={selected.length === 0} onClick={() => onChange([])}>
        {label('sessions.filters.allAgents')}
      </Chip>
      {bots.map((bot) => (
        <Chip
          key={bot.id}
          active={selected.includes(botFilter(bot.id))}
          onClick={() => onChange(toggle(selected, botFilter(bot.id)))}
        >
          <AgentAvatar
            name={bot.name}
            color={bot.color}
            src={agentIconFor(bot.avatar)}
            background={bot.avatarBackground}
          />
          <span className="max-w-32 truncate">{bot.name}</span>
        </Chip>
      ))}
      {showOpenCodeAgents
        ? agents.map((agent) => (
            <Chip
              key={agent.id}
              active={selected.includes(openCodeFilter(agent.id))}
              onClick={() => onChange(toggle(selected, openCodeFilter(agent.id)))}
            >
              <AgentAvatar name={agent.name} color={OPEN_CODE_COLOR} badge="OC" />
              <span className="max-w-32 truncate">{agent.name}</span>
            </Chip>
          ))
        : null}
    </Facet>
  )
}

/** Faceted filters for projects, agents, and session status. */
export function SessionFilterPanel({
  facets,
  projects,
  bots,
  agents,
  showOpenCodeAgents,
  onChange,
  onClear,
  panelRef,
  onKeyDown
}: {
  facets: SessionFacets
  projects: Project[]
  bots: Bot[]
  agents: AgentOption[]
  showOpenCodeAgents: boolean
  onChange: (facets: SessionFacets) => void
  onClear: () => void
  panelRef: React.Ref<HTMLDivElement>
  onKeyDown: React.KeyboardEventHandler<HTMLDivElement>
}): React.JSX.Element {
  const activeCount =
    facets.agents.length + facets.projects.length + (facets.status === 'all' ? 0 : 1)

  return (
    <div
      ref={panelRef}
      id="session-filter-panel"
      tabIndex={-1}
      role="group"
      aria-label={label('sessions.filters')}
      onKeyDown={onKeyDown}
      className="mx-2 mb-1 flex flex-col gap-3 rounded-lg border border-border/60 bg-card/40 p-2.5 outline-none"
    >
      <Facet title={label('sessions.filters.status')}>
        {STATUSES.map((status) => (
          <Chip
            key={status}
            active={facets.status === status}
            onClick={() => onChange({ ...facets, status })}
          >
            {label(STATUS_LABELS[status])}
          </Chip>
        ))}
      </Facet>

      <ProjectFacet
        projects={projects}
        selected={facets.projects}
        onChange={(next) => onChange({ ...facets, projects: next })}
      />

      <AgentFacet
        bots={bots}
        agents={agents}
        showOpenCodeAgents={showOpenCodeAgents}
        selected={facets.agents}
        onChange={(next) => onChange({ ...facets, agents: next })}
      />

      <div className="flex items-center justify-between border-t border-border/60 pt-2">
        <span className="text-[11px] text-muted-foreground">
          {activeCount > 0
            ? label('sessions.filters.count', { count: activeCount })
            : label('sessions.filters.none')}
        </span>
        <Button variant="ghost" size="xs" disabled={activeCount === 0} onClick={onClear}>
          {label('sessions.filters.clear')}
        </Button>
      </div>
    </div>
  )
}
