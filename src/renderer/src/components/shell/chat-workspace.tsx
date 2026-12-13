import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import { ChatPane, SessionConfigPanel } from '@/components/chat'
import { ToolPanel } from '@/components/tools'
import { TOOL_WIDTH_DEFAULT, TOOL_WIDTH_MAX, TOOL_WIDTH_MIN } from '@/lib/tool-width'
import { useAppStore } from '@/stores/app-store'
import { useLayoutStore } from '@/stores/layout-store'
import { ColumnHandle } from './column-handle'
import { AppNotice } from './app-notice'
import { SessionTabs } from './session-tabs'
import { TopBar } from './top-bar'

/** Chat column plus the tools column and their shared edge handle. */
export function ChatWorkspace(): React.JSX.Element {
  const toolWidth = useLayoutStore((state) => state.toolWidth)
  const toolOpen = useLayoutStore((state) => state.toolOpen)
  const setToolWidth = useLayoutStore((state) => state.setToolWidth)
  const setToolOpen = useLayoutStore((state) => state.setToolOpen)
  const setColumnResizing = useLayoutStore((state) => state.setColumnResizing)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  // Settings belong to one session: the panel opens for the session it was
  // toggled on and closes by itself when that session goes away.
  const [configFor, setConfigFor] = useState<string | null>(null)
  if (configFor !== null && configFor !== activeSessionID) setConfigFor(null)
  const configOpen = configFor !== null

  useEffect(() => {
    if (!configOpen) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented) return
      if (event.key === 'Escape') setConfigFor(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [configOpen])

  return (
    <>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* The thread strip sits above the session title: its tabs describe
              where this conversation came from, before the title names it. */}
          <SessionTabs />
          <TopBar
            configOpen={configOpen}
            onToggleConfig={() => setConfigFor(configOpen ? null : activeSessionID)}
          />
          <AppNotice />
          <SessionConfigPanel open={configOpen} />
          <ChatPane dimmed={configOpen} />
        </div>
        {/* Kept mounted so its content slides out with the column, like the
            navigation column, instead of vanishing before the edge arrives.
            The inner box holds the panel's real width so it is clipped rather
            than squashed while the column eases shut. */}
        <div
          id="tool-panel"
          data-slot="tool-panel"
          inert={!toolOpen}
          className="flex min-h-0 shrink-0 justify-end overflow-hidden transition-[width] duration-200 ease-linear"
          style={{ width: toolOpen ? toolWidth : 0 }}
        >
          <div className="h-full shrink-0" style={{ width: toolWidth }}>
            <ToolPanel />
          </div>
        </div>
      </div>
      <ColumnHandle
        side="left"
        width={toolWidth}
        min={TOOL_WIDTH_MIN}
        max={TOOL_WIDTH_MAX}
        collapsed={!toolOpen}
        controlsId="tool-panel"
        resizeLabel={label('tools.resize')}
        tabLabel={toolOpen ? label('tools.hide') : label('tools.show')}
        style={{ right: toolOpen ? toolWidth : 0 }}
        onResize={setToolWidth}
        onReset={() => setToolWidth(TOOL_WIDTH_DEFAULT)}
        onToggle={() => setToolOpen(!toolOpen)}
        onResizingChange={setColumnResizing}
      />
    </>
  )
}
