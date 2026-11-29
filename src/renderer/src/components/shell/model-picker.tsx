import { useAppStore } from '@/stores/app-store'
import { SelectField } from './select-field'

function modelKey(providerID: string, id: string): string {
  return `${providerID}/${id}`
}

/** Change the active session's model. */
export function ModelPicker(): React.JSX.Element {
  const models = useAppStore((state) => state.models)
  const sessions = useAppStore((state) => state.sessions)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const turns = useAppStore((state) =>
    state.activeSessionID ? state.turns[state.activeSessionID] : undefined
  )
  const setModel = useAppStore((state) => state.setModel)
  const session = sessions.find((item) => item.id === activeSessionID)
  const lastModel = [...(turns ?? [])]
    .reverse()
    .find((turn) => turn.role === 'assistant' && turn.model)?.model
  const activeModel = session?.model ?? lastModel
  const current = activeModel ? modelKey(activeModel.providerID, activeModel.id) : ''

  return (
    <SelectField
      label="Model"
      value={current}
      disabled={!session || models.length === 0}
      options={models.map((model) => ({
        value: modelKey(model.providerID, model.id),
        label: model.name,
        group: model.providerID
      }))}
      onChange={(value) => {
        const model = models.find((item) => modelKey(item.providerID, item.id) === value)
        if (model) void setModel(model)
      }}
    />
  )
}
