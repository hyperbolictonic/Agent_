import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { CreateDialog } from '@/components/common'
import { Input } from '@/components/ui/input'
import { useAgentPresets } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { AgentPresetPicker } from './agent-preset-picker'

/**
 * Create a new agent with its own workspace.
 * @chrome form - Name a new agent and pick its starting preset.
 * @surface agent.create - Create a new agent with its own workspace.
 */
export function CreateAgentDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const createBot = useAppStore((state) => state.createBot)
  const presets = useAgentPresets()
  const [name, setName] = useState('')
  const [presetID, setPresetID] = useState<string | null>(null)

  const change = (next: boolean): void => {
    if (!next) {
      setName('')
      setPresetID(null)
    }
    onOpenChange(next)
  }

  const save = async (): Promise<void> => {
    const value = name.trim()
    if (!value) return
    const preset = presets.find((item) => item.id === presetID)
    await createBot(value, preset?.instructions)
    change(false)
  }

  return (
    <CreateDialog
      open={open}
      onOpenChange={change}
      title={label('agents.create.title')}
      description={label('agents.create.description')}
      submitDisabled={!name.trim()}
      onSubmit={save}
      contentClassName="sm:max-w-lg"
    >
      <Input
        aria-label={label('agents.create.name')}
        value={name}
        placeholder="Research assistant"
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
      {presets.length > 0 ? (
        <AgentPresetPicker presets={presets} selectedID={presetID} onSelect={setPresetID} />
      ) : null}
    </CreateDialog>
  )
}
