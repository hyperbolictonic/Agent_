import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import type { ModuleDefinition } from '@/plugins/types'
import { useModules } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { ModuleDialog } from './module-dialog'
import { ModuleToggle } from './module-toggle'

function ModuleSettingsRow({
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
    <div className="flex items-start gap-3 p-4">
      <button className="group flex min-w-0 flex-1 items-start gap-3 text-left" onClick={onOpen}>
        <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-sm font-medium group-hover:underline">{name}</span>
            {module.required ? <Badge variant="secondary">{label('modules.core')}</Badge> : null}
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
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

/** Settings tab listing every bundled module and its toggle. */
export function ModulesSettings(): React.JSX.Element {
  const modules = useModules()
  const setModuleEnabled = useAppStore((state) => state.setModuleEnabled)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const selected = modules.find((item) => item.module.id === selectedID) ?? null

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{label('settings.modules.description')}</p>
      <div className="divide-y divide-border rounded-lg border border-border">
        {modules.map(({ module, enabled }) => (
          <ModuleSettingsRow
            key={module.id}
            module={module}
            enabled={enabled}
            onOpen={() => setSelectedID(module.id)}
            onToggle={() => void setModuleEnabled(module.id, !enabled)}
          />
        ))}
      </div>
      {modules.length === 0 ? <HintText>{label('modules.none')}</HintText> : null}

      <ModuleDialog
        module={selected?.module ?? null}
        enabled={selected?.enabled ?? false}
        onToggle={() => {
          if (selected) void setModuleEnabled(selected.module.id, !selected.enabled)
        }}
        onClose={() => setSelectedID(null)}
      />
    </div>
  )
}
