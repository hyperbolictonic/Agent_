import { label } from '../../../../shared/labels'
import {
  clampSidebarWidth,
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MAX,
  SIDEBAR_WIDTH_MIN
} from '@/lib/sidebar-width'
import { useLayoutStore } from '@/stores/layout-store'
import { ColumnHandle } from './column-handle'

/** The navigation column's shared resize edge and filing tab. */
export function SidebarColumnHandle(): React.JSX.Element {
  const width = useLayoutStore((state) => state.sidebarWidth)
  const open = useLayoutStore((state) => state.sidebarOpen)
  const setWidth = useLayoutStore((state) => state.setSidebarWidth)
  const setOpen = useLayoutStore((state) => state.setSidebarOpen)
  const setResizing = useLayoutStore((state) => state.setSidebarResizing)

  return (
    <ColumnHandle
      side="right"
      width={width}
      min={SIDEBAR_WIDTH_MIN}
      max={SIDEBAR_WIDTH_MAX}
      collapsed={!open}
      controlsId="app-sidebar"
      resizeLabel={label('nav.resize')}
      tabLabel={open ? label('nav.hide') : label('nav.show')}
      tabTop={112}
      style={{ left: `calc(var(--nav-width) + ${open ? width : 0}px)` }}
      onResize={(next) => setWidth(clampSidebarWidth(next))}
      onReset={() => setWidth(SIDEBAR_WIDTH_DEFAULT)}
      onToggle={() => setOpen(!open)}
      onResizingChange={setResizing}
    />
  )
}
