import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAgentPresets } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { AgentPresetPicker } from './agent-preset-picker'

/** Create a new agent with its own workspace. */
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
    setName('')
    setPresetID(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{label('agents.create.title')}</DialogTitle>
          <DialogDescription>{label('agents.create.description')}</DialogDescription>
        </DialogHeader>
        <Input
          aria-label={label('agents.create.name')}
          value={name}
          placeholder="Research assistant"
          autoFocus
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save()
          }}
        />
        {presets.length > 0 ? (
          <AgentPresetPicker presets={presets} selectedID={presetID} onSelect={setPresetID} />
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {label('common.cancel')}
          </Button>
          <Button onClick={() => void save()} disabled={!name.trim()}>
            {label('common.create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
