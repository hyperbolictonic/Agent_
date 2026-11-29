import { WrenchIcon } from 'lucide-react'
import { HintText } from '@/components/common'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useAppStore } from '@/stores/app-store'
import type { ToolPart } from '../../../../shared/types'

/** Show the active session's tool calls in the activity tab. */
export function ActivityList(): React.JSX.Element {
  const turns = useAppStore((state) =>
    state.activeSessionID ? state.turns[state.activeSessionID] : undefined
  )
  const tools = (turns ?? []).flatMap((turn) =>
    turn.parts.filter((part): part is ToolPart => part.type === 'tool')
  )

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-2 p-3">
        {tools.length === 0 ? (
          <HintText>Tool calls will appear here.</HintText>
        ) : (
          tools.map((tool) => (
            <div
              key={tool.id}
              className="rounded-md border border-border/60 bg-card/30 p-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <WrenchIcon className="size-3.5" />
                <span className="truncate font-medium">{tool.name}</span>
                <span className="ms-auto text-muted-foreground">{tool.status}</span>
              </div>
              {tool.output ? (
                <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap text-[11px] text-muted-foreground">
                  {tool.output}
                </pre>
              ) : null}
            </div>
          ))
        )}
      </div>
    </ScrollArea>
  )
}
