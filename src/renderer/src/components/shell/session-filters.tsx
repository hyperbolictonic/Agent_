import { ArrowUpDownIcon, FolderIcon, FunnelIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { SidebarGroupLabel } from '@/components/ui/sidebar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AgentOption, Bot } from '../../../../shared/types'
import type { SessionSort } from '@/stores/app-state'
import { agentIconFor } from '@/lib/agent-icons'
import { AgentAvatar, OPEN_CODE_COLOR } from './agent-avatar'
import { botFilter, NO_PROJECT, openCodeFilter } from './session-filter'

const ALL_AGENTS = 'all'
const ALL_PROJECTS = 'all'

const triggerClass =
  'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted aria-expanded:text-foreground'

function SearchBox({
  query,
  onQueryChange,
  onCollapse
}: {
  query: string
  onQueryChange: (query: string) => void
  onCollapse: () => void
}): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div id="session-search" role="search" className="pl-2">
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          ref={inputRef}
          autoFocus
          aria-label={label('sessions.search')}
          placeholder={label('sessions.search')}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onBlur={() => {
            if (query === '') onCollapse()
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            if (query !== '') {
              onQueryChange('')
              return
            }
            onCollapse()
            event.currentTarget.blur()
          }}
        />
        {query !== '' ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label={label('sessions.search.clear')}
              onClick={() => {
                onQueryChange('')
                inputRef.current?.focus()
              }}
            >
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>
    </div>
  )
}

function SortMenu({
  sort,
  onSortChange
}: {
  sort: SessionSort
  onSortChange: (sort: SessionSort) => void
}): React.JSX.Element {
  const tooltip = label('sessions.sort')

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={`${tooltip}: ${label(`sessions.sort.${sort}`)}`}
              className={cn(triggerClass, sort === 'project' && 'bg-muted/60 text-foreground')}
            >
              <ArrowUpDownIcon className="size-4" />
            </DropdownMenuTrigger>
          }
        />
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup
          value={sort}
          onValueChange={(value) => onSortChange(value as SessionSort)}
        >
          <DropdownMenuRadioItem value="recent">
            {label('sessions.sort.recent')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="project">
            {label('sessions.sort.project')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ProjectFilterMenu({
  projects,
  projectFilter,
  onProjectChange
}: {
  projects: Project[]
  projectFilter: string | null
  onProjectChange: (projectID: string | null) => void
}): React.JSX.Element {
  const selected = projects.find((project) => project.id === projectFilter)
  const tooltip = selected
    ? label('sessions.filter.projectActive', { name: selected.name })
    : projectFilter === NO_PROJECT
      ? label('sessions.projectFilter.none')
      : label('sessions.filter.project')

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={tooltip}
              className={cn(
                triggerClass,
                projectFilter !== null && 'bg-muted/60 text-foreground ring-1 ring-ring/40'
              )}
            >
              <FolderIcon className="size-4" />
            </DropdownMenuTrigger>
          }
        />
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuRadioGroup
          value={projectFilter ?? ALL_PROJECTS}
          onValueChange={(value) => onProjectChange(value === ALL_PROJECTS ? null : String(value))}
        >
          <DropdownMenuRadioItem value={ALL_PROJECTS}>
            {label('sessions.projectFilter.all')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value={NO_PROJECT}>
            {label('sessions.projectFilter.none')}
          </DropdownMenuRadioItem>
          {projects.length > 0 ? <DropdownMenuSeparator /> : null}
          {projects.map((project) => (
            <DropdownMenuRadioItem key={project.id} value={project.id}>
              <span className="truncate">{project.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function AgentFilterMenu({
  bots,
  agents,
  showOpenCodeAgents,
  agentFilter,
  onAgentChange
}: {
  bots: Bot[]
  agents: AgentOption[]
  showOpenCodeAgents: boolean
  agentFilter: string | null
  onAgentChange: (filter: string | null) => void
}): React.JSX.Element {
  const selectedBot = agentFilter
    ? bots.find((bot) => botFilter(bot.id) === agentFilter)
    : undefined
  const selectedAgent = agentFilter
    ? agents.find((agent) => openCodeFilter(agent.id) === agentFilter)
    : undefined
  const activeName = selectedBot?.name ?? selectedAgent?.name ?? null
  const tooltip = activeName
    ? label('sessions.filter.active', { name: activeName })
    : label('sessions.filter.agent')

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={tooltip}
              className={cn(
                triggerClass,
                activeName && 'bg-muted/60 text-foreground ring-1 ring-ring/40'
              )}
            >
              {selectedBot ? (
                <AgentAvatar
                  name={selectedBot.name}
                  color={selectedBot.color}
                  src={agentIconFor(selectedBot.avatar)}
                  background={selectedBot.avatarBackground}
                />
              ) : selectedAgent ? (
                <AgentAvatar name={selectedAgent.name} color={OPEN_CODE_COLOR} badge="OC" />
              ) : (
                <FunnelIcon className="size-4" />
              )}
            </DropdownMenuTrigger>
          }
        />
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuRadioGroup
          value={agentFilter ?? ALL_AGENTS}
          onValueChange={(value) => onAgentChange(value === ALL_AGENTS ? null : String(value))}
        >
          <DropdownMenuRadioItem value={ALL_AGENTS}>
            {label('sessions.filter.all')}
          </DropdownMenuRadioItem>
          {bots.map((bot) => (
            <DropdownMenuRadioItem key={bot.id} value={botFilter(bot.id)}>
              <AgentAvatar
                name={bot.name}
                color={bot.color}
                src={agentIconFor(bot.avatar)}
                background={bot.avatarBackground}
              />
              <span className="truncate">{bot.name}</span>
            </DropdownMenuRadioItem>
          ))}
          {showOpenCodeAgents && agents.length > 0 ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{label('agents.openCode')}</DropdownMenuLabel>
              {agents.map((agent) => (
                <DropdownMenuRadioItem key={agent.id} value={openCodeFilter(agent.id)}>
                  <AgentAvatar name={agent.name} color={OPEN_CODE_COLOR} badge="OC" />
                  <span className="truncate">{agent.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </>
          ) : null}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** New-session button for the session list header. */
function NewSessionAction({ onNewSession }: { onNewSession: () => void }): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label('sessions.new')}
            onClick={onNewSession}
          >
            <PlusIcon />
          </Button>
        }
      />
      <TooltipContent>{label('sessions.new')}</TooltipContent>
    </Tooltip>
  )
}

/** Compact search, sort, project/agent filters, and new-session actions. */
export function SessionFilters({
  bots,
  agents,
  projects,
  showOpenCodeAgents,
  query,
  agentFilter,
  projectFilter,
  sort,
  onQueryChange,
  onAgentChange,
  onProjectChange,
  onSortChange,
  onNewSession
}: {
  bots: Bot[]
  agents: AgentOption[]
  projects: Project[]
  showOpenCodeAgents: boolean
  query: string
  agentFilter: string | null
  projectFilter: string | null
  sort: SessionSort
  onQueryChange: (query: string) => void
  onAgentChange: (filter: string | null) => void
  onProjectChange: (projectID: string | null) => void
  onSortChange: (sort: SessionSort) => void
  onNewSession: () => void
}): React.JSX.Element {
  const [searchOpen, setSearchOpen] = useState(query !== '')
  const expanded = searchOpen || query !== ''

  const toggleSearch = (): void => {
    if (expanded) {
      onQueryChange('')
      setSearchOpen(false)
      return
    }
    setSearchOpen(true)
  }

  return (
    <div className="flex flex-col gap-1 pb-1">
      <div className="flex items-center gap-1">
        <SidebarGroupLabel className="flex-1">{label('module.sessions.name')}</SidebarGroupLabel>
        <div className="flex shrink-0 items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={expanded ? label('sessions.search.close') : label('sessions.search')}
                  aria-expanded={expanded}
                  aria-controls={expanded ? 'session-search' : undefined}
                  onClick={toggleSearch}
                >
                  <SearchIcon />
                </Button>
              }
            />
            <TooltipContent>
              {expanded ? label('sessions.search.close') : label('sessions.search')}
            </TooltipContent>
          </Tooltip>

          <SortMenu sort={sort} onSortChange={onSortChange} />
          <ProjectFilterMenu
            projects={projects}
            projectFilter={projectFilter}
            onProjectChange={onProjectChange}
          />
          <AgentFilterMenu
            bots={bots}
            agents={agents}
            showOpenCodeAgents={showOpenCodeAgents}
            agentFilter={agentFilter}
            onAgentChange={onAgentChange}
          />
          <NewSessionAction onNewSession={onNewSession} />
        </div>
      </div>

      {expanded ? (
        <SearchBox
          query={query}
          onQueryChange={onQueryChange}
          onCollapse={() => setSearchOpen(false)}
        />
      ) : null}
    </div>
  )
}
