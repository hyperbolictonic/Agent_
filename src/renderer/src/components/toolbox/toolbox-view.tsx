import { PlusIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { SidebarActionGroup } from '@/components/shell/sidebar-action-group'
import { useToolboxStore } from '@/stores/toolbox-store'

/**
 * Toolbox nav entry: a New tool action that opens the create dialog shared
 * with the page header. The list itself lives on the ToolboxManager page.
 * @surface view.toolbox - Browse, inspect, create, run, and archive local tools.
 */
export function ToolboxView(): React.JSX.Element {
  const setCreateOpen = useToolboxStore((state) => state.setCreateOpen)

  return (
    <SidebarActionGroup
      groupLabel={label('module.toolbox.name')}
      actionLabel={label('toolbox.new')}
      icon={<PlusIcon />}
      onClick={() => setCreateOpen(true)}
    />
  )
}
