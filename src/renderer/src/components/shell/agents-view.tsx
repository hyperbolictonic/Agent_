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
                  <span
                    aria-hidden
                    className="size-4 shrink-0 rounded-sm"
                    style={{ backgroundColor: bot.color }}
                  />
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
