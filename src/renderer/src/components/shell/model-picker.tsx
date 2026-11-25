import { useAppStore } from '@/stores/app-store'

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
  const groups = new Map<string, typeof models>()
  for (const model of models) {
    const group = groups.get(model.providerID) ?? []
    group.push(model)
    groups.set(model.providerID, group)
  }

  return (
    <select
      aria-label="Model"
      className="h-7 max-w-48 rounded-md border border-input bg-transparent px-2 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      value={current}
      disabled={!session || models.length === 0}
      onChange={(event) => {
        const model = models.find(
          (item) => modelKey(item.providerID, item.id) === event.target.value
        )
        if (model) void setModel(model)
      }}
    >
      {current ? null : (
        <option value="" disabled>
          Model
        </option>
      )}
      {[...groups].map(([providerID, items]) => (
        <optgroup key={providerID} label={providerID}>
          {items.map((model) => (
            <option
              key={modelKey(model.providerID, model.id)}
              value={modelKey(model.providerID, model.id)}
            >
              {model.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
