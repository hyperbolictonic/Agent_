import { useAppStore } from '@/stores/app-store'
import { SelectField } from './select-field'

/** Change the active session's agent. */
export function AgentPicker(): React.JSX.Element {
  const agents = useAppStore((state) => state.agents)
  const sessions = useAppStore((state) => state.sessions)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const turns = useAppStore((state) =>
    state.activeSessionID ? state.turns[state.activeSessionID] : undefined
  )
  const setAgent = useAppStore((state) => state.setAgent)
  const session = sessions.find((item) => item.id === activeSessionID)
  const lastAgent = [...(turns ?? [])]
    .reverse()
    .find((turn) => turn.role === 'assistant' && turn.agent)?.agent
  const current = session?.agent ?? lastAgent ?? agents[0]?.id ?? ''

  return (
    <SelectField
      label="Agent"
      value={current}
      maxWidth="max-w-36"
      disabled={!session || agents.length === 0}
      options={agents.map((agent) => ({ value: agent.id, label: agent.name }))}
      onChange={(value) => void setAgent(value)}
    />
  )
}
