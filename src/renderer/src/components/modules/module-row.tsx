import { label } from '../../../../shared/labels'
import { Badge } from '@/components/ui/badge'
import type { ModuleDefinition } from '@/plugins/types'
import { ModuleToggle } from './module-toggle'

/** One module row in the Modules view. */
export function ModuleRow({
  module,
  enabled,
  onOpen,
  onToggle
}: {
  module: ModuleDefinition
  enabled: boolean
  onOpen: () => void
  onToggle: () => void
}): React.JSX.Element {
  const Icon = module.icon
  const name = label(module.nameKey)

  return (
    <div className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-muted/40">
      <button className="flex min-w-0 flex-1 items-start gap-2 text-left" onClick={onOpen}>
        <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm">{name}</span>
            {module.required ? <Badge variant="secondary">{label('modules.core')}</Badge> : null}
          </span>
          <span className="block line-clamp-2 text-xs text-muted-foreground">
            {label(module.summaryKey)}
          </span>
        </span>
      </button>
      <ModuleToggle
        checked={enabled}
        disabled={module.required}
        labelText={label('modules.toggle', { name })}
        onChange={onToggle}
      />
    </div>
  )
}
