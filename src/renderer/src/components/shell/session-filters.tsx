import { ArrowUpDownIcon, FunnelIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import type { AgentOption, Bot } from '../../../../shared/types'
import type { SessionFacets, SessionSort } from '@/stores/app-state'
import { EMPTY_SESSION_FACETS } from '@/stores/app-state'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SessionFilterPanel } from './session-filter-panel'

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
              className={cn(triggerClass, sort !== 'recent' && 'bg-muted/60 text-foreground')}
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
          <DropdownMenuRadioItem value="alphabetical">
            {label('sessions.sort.alphabetical')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="reverse">
            {label('sessions.sort.reverse')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SessionActions({
  panel,
  setPanel,
  filterButton,
  filterLabel,
  activeCount,
  sort,
  onSortChange,
  onNewSession
}: {
  panel: 'search' | 'filter' | null
  setPanel: (panel: 'search' | 'filter' | null) => void
  filterButton: React.Ref<HTMLButtonElement>
  filterLabel: string
  activeCount: number
  sort: SessionSort
  onSortChange: (sort: SessionSort) => void
  onNewSession: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-end gap-0.5 px-2">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={
                panel === 'search' ? label('sessions.search.close') : label('sessions.search')
              }
              aria-expanded={panel === 'search'}
              aria-controls={panel === 'search' ? 'session-search' : undefined}
              onClick={() => setPanel(panel === 'search' ? null : 'search')}
            >
              <SearchIcon />
            </Button>
          }
        />
        <TooltipContent>
          {panel === 'search' ? label('sessions.search.close') : label('sessions.search')}
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              ref={filterButton}
              variant="ghost"
              size="icon-sm"
              aria-label={filterLabel}
              aria-expanded={panel === 'filter'}
              aria-controls={panel === 'filter' ? 'session-filter-panel' : undefined}
              className="relative"
              onClick={() => setPanel(panel === 'filter' ? null : 'filter')}
            >
              <FunnelIcon />
              {activeCount > 0 ? (
                <span
                  aria-hidden
                  className="absolute -top-0.5 -right-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-1 text-[9px] leading-none font-semibold text-primary-foreground"
                >
                  {activeCount}
                </span>
              ) : null}
            </Button>
          }
        />
        <TooltipContent>{filterLabel}</TooltipContent>
      </Tooltip>

      <SortMenu sort={sort} onSortChange={onSortChange} />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label('sessions.new')}
        onClick={onNewSession}
      >
        <PlusIcon />
      </Button>
    </div>
  )
}

/** Search, faceted filters, sort, and new-session actions for the session list. */
export function SessionFilters({
  bots,
  agents,
  projects,
  showOpenCodeAgents,
  query,
  facets,
  sort,
  onQueryChange,
  onFacetsChange,
  onSortChange,
  onNewSession
}: {
  bots: Bot[]
  agents: AgentOption[]
  projects: Project[]
  showOpenCodeAgents: boolean
  query: string
  facets: SessionFacets
  sort: SessionSort
  onQueryChange: (query: string) => void
  onFacetsChange: (facets: SessionFacets) => void
  onSortChange: (sort: SessionSort) => void
  onNewSession: () => void
}): React.JSX.Element {
  const [panel, setPanel] = useState<'search' | 'filter' | null>(null)
  const filterButton = useRef<HTMLButtonElement>(null)
  const filterPanel = useRef<HTMLDivElement>(null)
  const activeCount =
    facets.agents.length + facets.projects.length + (facets.status === 'all' ? 0 : 1)
  const filterLabel =
    activeCount > 0
      ? label('sessions.filters.active', { count: activeCount })
      : label('sessions.filters')

  useEffect(() => {
    if (panel === 'filter') filterPanel.current?.focus()
  }, [panel])

  const closeFilters = (): void => {
    setPanel(null)
    filterButton.current?.focus()
  }

  return (
    <div className="flex flex-col gap-1 pb-1">
      <SessionActions
        panel={panel}
        setPanel={setPanel}
        filterButton={filterButton}
        filterLabel={filterLabel}
        activeCount={activeCount}
        sort={sort}
        onSortChange={onSortChange}
        onNewSession={onNewSession}
      />

      {panel === 'search' ? (
        <SearchBox query={query} onQueryChange={onQueryChange} onCollapse={() => setPanel(null)} />
      ) : null}

      {panel === 'filter' ? (
        <SessionFilterPanel
          facets={facets}
          projects={projects}
          bots={bots}
          agents={agents}
          showOpenCodeAgents={showOpenCodeAgents}
          onChange={onFacetsChange}
          onClear={() => onFacetsChange(EMPTY_SESSION_FACETS)}
          panelRef={filterPanel}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              closeFilters()
            }
          }}
        />
      ) : null}
    </div>
  )
}
