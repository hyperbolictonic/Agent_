import { label } from '../../../../shared/labels'
import { useActiveSession, useActiveTurns } from '@/hooks/use-active-session'
import { useAppStore } from '@/stores/app-store'
import { SelectField } from './select-field'

function modelKey(providerID: string, id: string): string {
  return `${providerID}/${id}`
}

/** Change the active session's model. */
export function ModelPicker(): React.JSX.Element {
  const models = useAppStore((state) => state.models)
  const session = useActiveSession()
  const turns = useActiveTurns()
  const setModel = useAppStore((state) => state.setModel)
  const lastModel = [...turns]
    .reverse()
    .find((turn) => turn.role === 'assistant' && turn.model)?.model
  const activeModel = session?.model ?? lastModel
  const current = activeModel ? modelKey(activeModel.providerID, activeModel.id) : ''

  return (
    <SelectField
      label={label('chat.model')}
      placeholder={label('chat.default')}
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
