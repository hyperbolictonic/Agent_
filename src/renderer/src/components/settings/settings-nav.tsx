import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { SettingsTab } from '@/stores/app-state'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { AgentSection } from './agent-settings'

export type { SettingsTab } from '@/stores/app-state'

const AGENT_SECTIONS: AgentSection[] = ['roles', 'avatars', 'teams', 'projects']

const SECTION_LABELS = {
  roles: 'settings.agents.roles',
  avatars: 'settings.agents.avatars',
  teams: 'settings.agents.teams',
  projects: 'settings.agents.projects'
} as const

function navClass(active: boolean): string {
  return cn(
    'flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm text-foreground/60 transition-colors outline-none hover:bg-muted/50 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
    active && 'bg-muted text-foreground'
  )
}

function NavItem({
  active,
  onClick,
  children
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      className={navClass(active)}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** Settings rail: top-level pages with the agent sections in an accordion. */
export function SettingsNav({
  tab,
  onSelect
}: {
  tab: SettingsTab
  onSelect: (tab: SettingsTab) => void
}): React.JSX.Element {
  const [agentsOpen, setAgentsOpen] = useState(true)
  const agentsActive = AGENT_SECTIONS.includes(tab as AgentSection)

  const changeAgentsOpen = (open: boolean): void => {
    setAgentsOpen(open)
    if (open && !agentsActive) onSelect('roles')
  }

  return (
    <nav
      aria-label={label('settings.title')}
      className="w-52 shrink-0 border-r border-border/60 p-3"
    >
      <ul className="flex flex-col gap-1">
        <li>
          <NavItem active={tab === 'general'} onClick={() => onSelect('general')}>
            {label('settings.tabs.general')}
          </NavItem>
        </li>
        <li>
          <NavItem active={tab === 'appearance'} onClick={() => onSelect('appearance')}>
            {label('settings.tabs.appearance')}
          </NavItem>
        </li>
        <li>
          <NavItem active={tab === 'toolbox'} onClick={() => onSelect('toolbox')}>
            {label('settings.tabs.toolbox')}
          </NavItem>
        </li>
        <li>
          <NavItem active={tab === 'mcp'} onClick={() => onSelect('mcp')}>
            {label('settings.tabs.mcp')}
          </NavItem>
        </li>
        <li>
          <Collapsible open={agentsOpen} onOpenChange={changeAgentsOpen}>
            <CollapsibleTrigger className={navClass(agentsActive)}>
              <span className="flex-1">{label('settings.tabs.agents')}</span>
              <ChevronDownIcon
                className={cn(
                  'size-4 shrink-0 text-muted-foreground transition-transform',
                  agentsOpen && 'rotate-180'
                )}
              />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="mt-1 flex flex-col gap-1 border-l border-border/60 ps-3">
                {AGENT_SECTIONS.map((section) => (
                  <li key={section}>
                    <NavItem active={tab === section} onClick={() => onSelect(section)}>
                      {label(SECTION_LABELS[section])}
                    </NavItem>
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </li>
        <li>
          <NavItem active={tab === 'modules'} onClick={() => onSelect('modules')}>
            {label('settings.tabs.modules')}
          </NavItem>
        </li>
      </ul>
    </nav>
  )
}
