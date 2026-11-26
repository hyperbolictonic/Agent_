import { useState } from 'react'
import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { SidebarGroup, SidebarGroupContent, SidebarGroupLabel } from '@/components/ui/sidebar'
import { useModules } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'
import { ModuleDialog } from './module-dialog'
import { ModuleRow } from './module-row'

/** List every module in the build and toggle the optional ones. */
export function ModulesView(): React.JSX.Element {
  const modules = useModules()
  const setModuleEnabled = useAppStore((state) => state.setModuleEnabled)
  const [selectedID, setSelectedID] = useState<string | null>(null)
  const selected = modules.find((item) => item.module.id === selectedID) ?? null

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>{label('module.modules.name')}</SidebarGroupLabel>
        <SidebarGroupContent>
          <div className="flex flex-col gap-0.5">
            {modules.map(({ module, enabled }) => (
              <ModuleRow
                key={module.id}
                module={module}
                enabled={enabled}
                onOpen={() => setSelectedID(module.id)}
                onToggle={() => void setModuleEnabled(module.id, !enabled)}
              />
            ))}
            {modules.length === 0 ? <HintText>{label('modules.none')}</HintText> : null}
          </div>
        </SidebarGroupContent>
      </SidebarGroup>

      <ModuleDialog
        module={selected?.module ?? null}
        enabled={selected?.enabled ?? false}
        onToggle={() => {
          if (selected) void setModuleEnabled(selected.module.id, !selected.enabled)
        }}
        onClose={() => setSelectedID(null)}
      />
    </>
  )
}
