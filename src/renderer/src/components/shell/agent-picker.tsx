import { label } from '../../../../shared/labels'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useActiveSession, useActiveTurns } from '@/hooks/use-active-session'
import { useAppStore } from '@/stores/app-store'

/** Change the active session's OpenCode agent. */
export function AgentPicker(): React.JSX.Element {
  const agents = useAppStore((state) => state.agents)
  const session = useActiveSession()
  const turns = useActiveTurns()
  const setAgent = useAppStore((state) => state.setAgent)
  const lastAgent = [...turns]
    .reverse()
    .find((turn) => turn.role === 'assistant' && turn.agent)?.agent
  const current = session?.agent ?? lastAgent ?? agents[0]?.id ?? ''

  return (
    <Select
      value={current || null}
      disabled={!session || agents.length === 0}
      onValueChange={(next) => {
        if (next) void setAgent(next)
      }}
    >
      <SelectTrigger size="sm" aria-label={label('chat.agent')} className="w-36 text-xs">
        <SelectValue placeholder={label('chat.default')}>
          {(key: string | null) =>
            agents.find((agent) => agent.id === key)?.name ?? label('chat.default')
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        <SelectGroup>
          {agents.map((agent) => (
            <SelectItem key={agent.id} value={agent.id}>
              {agent.name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
