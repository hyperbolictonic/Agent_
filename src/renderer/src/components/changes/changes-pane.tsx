import { FileDiffIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLayoutStore } from '@/stores/layout-store'
import { ChangeDiff } from './change-diff'
import { ChangeList } from './changes-list'
import { useChanges, type DiffTarget } from './use-changes'

/** The tools column needs this much room before the diff joins the list. */
const SPLIT_MIN_TOOL_WIDTH = 560

/**
 * The workspace's uncommitted changes: a list of files git reports, and the
 * patch for the one selected.
 * @surface panel.changes - Review uncommitted workspace changes.
 */
export function ChangesPane(): React.JSX.Element {
  const botID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chatID = chat?.id ?? null
  const toolWidth = useLayoutStore((state) => state.toolWidth)
  const [selected, setSelected] = useState<string | null>(null)

  const target = useMemo<DiffTarget | null>(
    () => (chatID ? { chatID } : botID ? { botID } : null),
    [botID, chatID]
  )
  const changes = useChanges(target)

  if (!target) {
    return <p className="p-3 text-xs text-muted-foreground">No agent selected.</p>
  }

  const active = selected && changes.files.some((file) => file.path === selected) ? selected : null

  const list = (
    <ChangeList
      files={changes.files}
      loaded={changes.loaded}
      error={changes.error}
      active={active}
      onSelect={setSelected}
      onRefresh={changes.refresh}
    />
  )

  const body = active ? (
    <ChangeDiff target={target} path={active} />
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <FileDiffIcon className="size-5 text-muted-foreground" />
      <p className="text-xs text-muted-foreground">Pick a changed file to see its diff.</p>
    </div>
  )

  if (toolWidth < SPLIT_MIN_TOOL_WIDTH) {
    return (
      <div className="panel-column">
        <div className="flex min-h-0 flex-1 flex-col">{list}</div>
        {active ? (
          <div className="h-2/5 min-h-0 shrink-0 border-t border-border/60">{body}</div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="w-60 shrink-0 border-e border-border/60">{list}</div>
      <div className="pane-fill min-w-0 overflow-auto">{body}</div>
    </div>
  )
}
