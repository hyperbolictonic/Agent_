import { label } from '../../../../shared/labels'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { ModuleDefinition } from '@/plugins/types'
import { Row, ToggleSwitch } from '@/components/common'

/** Explain one module and let the user toggle it. */
export function ModuleDialog({
  module,
  enabled,
  onToggle,
  onClose
}: {
  module: ModuleDefinition | null
  enabled: boolean
  onToggle: () => void
  onClose: () => void
}): React.JSX.Element {
  const Icon = module?.icon
  const name = module ? label(module.nameKey) : ''

  return (
    <Dialog
      open={module !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent>
        {module && Icon ? (
          <>
            <DialogHeader>
              <DialogTitle>
                <Row>
                  <Icon className="size-4" />
                  {name}
                </Row>
              </DialogTitle>
              <DialogDescription>{label(module.summaryKey)}</DialogDescription>
            </DialogHeader>
            {module.detailKey ? (
              <p className="text-sm text-muted-foreground">{label(module.detailKey)}</p>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {label('modules.version', { version: module.version })}
              </span>
              <ToggleSwitch
                checked={enabled}
                disabled={module.required}
                labelText={label('modules.toggle', { name })}
                onChange={onToggle}
              />
            </div>
            {module.required ? (
              <p className="text-xs text-muted-foreground">{label('modules.locked')}</p>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
