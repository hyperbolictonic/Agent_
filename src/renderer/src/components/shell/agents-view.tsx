import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import { botCandidate, openCodeCandidate } from './chat-candidates'
import { AgentIdentity } from './agent-identity'
import { CreateAgentDialog } from './create-agent-dialog'

/** List the app agents for management and show OpenCode agents read-only.  * @surface view.agents - Roster of app agents and OpenCode agents.
 */
export function AgentsView(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const agents = useAppStore((state) => state.agents)
  const showOpenCodeAgents = useAppStore((state) => state.showOpenCodeAgents)
  const selectedAgentID = useAppStore((state) => state.selectedAgentID)
  const setSelectedAgentID = useAppStore((state) => state.setSelectedAgentID)
  const [creating, setCreating] = useState(false)

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>{label('module.agents.name')}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={() => setCreating(true)} tooltip={label('agents.new')}>
                <PlusIcon />
                <span>{label('agents.new')}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            {bots.map((bot) => (
              <SidebarMenuItem key={bot.id}>
                <SidebarMenuButton
                  isActive={bot.id === selectedAgentID}
                  onClick={() => setSelectedAgentID(bot.id)}
                  tooltip={bot.name}
                >
                  <AgentIdentity look={botCandidate(bot)} />
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {showOpenCodeAgents && agents.length > 0 ? (
        <SidebarGroup>
          <SidebarGroupLabel>{label('agents.openCode')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {agents.map((agent) => (
                <SidebarMenuItem key={agent.id}>
                  <div className="flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-sm">
                    <AgentIdentity look={openCodeCandidate(agent)} />
                  </div>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
            <p className="px-2 pt-1 text-[11px] text-muted-foreground">
              {label('agents.openCodeHint')}
            </p>
          </SidebarGroupContent>
        </SidebarGroup>
      ) : null}

      <CreateAgentDialog open={creating} onOpenChange={setCreating} />
    </>
  )
}
