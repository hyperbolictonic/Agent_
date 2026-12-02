import { label } from '../../../../shared/labels'
import { useActiveSession, useActiveTurns } from '@/hooks/use-active-session'
import { useAppStore } from '@/stores/app-store'
import { SelectField } from './select-field'

/** Change the active session's agent. */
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
    <SelectField
      label={label('chat.agent')}
      placeholder={label('chat.default')}
      value={current}
      maxWidth="max-w-36"
      disabled={!session || agents.length === 0}
      options={agents.map((agent) => ({ value: agent.id, label: agent.name }))}
      onChange={(value) => void setAgent(value)}
    />
  )
}
