import { label } from '../../../../shared/labels'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { ModuleDefinition } from '@/plugins/types'
import { MetaText, Row, ToggleSwitch } from '@/components/common'

/**
 * Explain one module and let the user toggle it.
 * @chrome detail - Read one module's summary and toggle it.
 * @surface module.details - Show one module summary and its toggle.
 */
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
              <MetaText>{label('modules.version', { version: module.version })}</MetaText>
              <ToggleSwitch
                checked={enabled}
                disabled={module.required}
                labelText={label('modules.toggle', { name })}
                onChange={onToggle}
              />
            </div>
            {module.required ? <MetaText as="p">{label('modules.locked')}</MetaText> : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
