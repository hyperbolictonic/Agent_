import { label } from '../../../../shared/labels'
import { ChatPane } from '@/components/chat'
import { ToolPanel } from '@/components/tools'
import { TOOL_WIDTH_DEFAULT, TOOL_WIDTH_MAX, TOOL_WIDTH_MIN } from '@/lib/tool-width'
import { useLayoutStore } from '@/stores/layout-store'
import { ColumnHandle } from './column-handle'
import { TopBar } from './top-bar'

/** Chat column plus the tools column and their shared edge handle. */
export function ChatWorkspace(): React.JSX.Element {
  const toolWidth = useLayoutStore((state) => state.toolWidth)
  const toolOpen = useLayoutStore((state) => state.toolOpen)
  const setToolWidth = useLayoutStore((state) => state.setToolWidth)
  const setToolOpen = useLayoutStore((state) => state.setToolOpen)

  return (
    <>
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChatPane />
        </div>
        <div
          id="tool-panel"
          className="min-h-0 shrink-0 overflow-hidden"
          style={{ width: toolOpen ? toolWidth : 0 }}
        >
          {toolOpen ? <ToolPanel /> : null}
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
        tabTop={64}
        style={{ top: 'var(--top-bar-height)', right: toolOpen ? toolWidth : 0 }}
        onResize={setToolWidth}
        onReset={() => setToolWidth(TOOL_WIDTH_DEFAULT)}
        onToggle={() => setToolOpen(!toolOpen)}
      />
    </>
  )
}
