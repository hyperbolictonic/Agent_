import { FileDiffIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { ChangeDiff } from './change-diff'
import { ChangeList } from './changes-list'
import { ChangesLayout } from './changes-layout'
import { useChanges, type DiffTarget } from './use-changes'

/** The workspace's uncommitted changes, from git. */
export function WorkingChanges({ wide }: { wide: boolean }): React.JSX.Element {
  const botID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chatID = chat?.id ?? null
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

  return (
    <ChangesLayout
      wide={wide}
      showBody={active !== null}
      list={
        <ChangeList
          files={changes.files}
          loaded={changes.loaded}
          repo={changes.repo}
          error={changes.error}
          active={active}
          onSelect={setSelected}
          onRefresh={changes.refresh}
        />
      }
      body={
        active ? (
          <ChangeDiff target={target} path={active} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <FileDiffIcon className="size-5 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Pick a changed file to see its diff.</p>
          </div>
        )
      }
    />
  )
}
