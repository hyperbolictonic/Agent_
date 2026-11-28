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
import { AgentAvatar } from './agent-avatar'
import { CreateAgentDialog } from './create-agent-dialog'

/** List the agents and create a new one. */
export function AgentsView(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const selectBot = useAppStore((state) => state.selectBot)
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
                  isActive={bot.id === activeBotID}
                  onClick={() => void selectBot(bot.id)}
                  tooltip={bot.name}
                >
                  <AgentAvatar bot={bot} />
                  <span className="truncate">{bot.name}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      <CreateAgentDialog open={creating} onOpenChange={setCreating} />
    </>
  )
}
