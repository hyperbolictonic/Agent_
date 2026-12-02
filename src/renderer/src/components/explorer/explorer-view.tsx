import { useMemo } from 'react'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLayoutStore } from '@/stores/layout-store'
import { FileTree, type TreeTarget } from './file-tree'
import { FileViewer } from './file-viewer'

/** The tools column needs this much room before the viewer joins the tree. */
const VIEWER_MIN_TOOL_WIDTH = 560

/**
 * Browse the active agent or chat workspace. The tree fills the tab on its own
 * until the column is wide enough to hold a viewer beside it.
 * @surface panel.explorer - Browse the active agent or chat workspace files.
 */
export function ExplorerView(): React.JSX.Element {
  const botID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chatID = chat?.id ?? null
  const selectedFile = useAppStore((state) => state.selectedFile)
  const selectFile = useAppStore((state) => state.selectFile)
  const setToolPanelTab = useAppStore((state) => state.setToolPanelTab)
  const toolWidth = useLayoutStore((state) => state.toolWidth)

  const target = useMemo<TreeTarget | null>(() => {
    if (chatID) return { chatID }
    if (botID) return { botID }
    return null
  }, [botID, chatID])

  if (!target) {
    return (
      <div className="p-3">
        <p className="text-xs text-muted-foreground">No agent selected.</p>
      </div>
    )
  }

  const wide = toolWidth >= VIEWER_MIN_TOOL_WIDTH

  const open = (path: string): void => {
    selectFile(path)
    // Without room for the viewer, hand the file to the Preview tab as before.
    if (!wide) setToolPanelTab('preview')
  }

  if (!wide) {
    return (
      <FileTree
        target={target}
        chatScoped={Boolean(chatID)}
        selectedPath={selectedFile}
        onSelectFile={open}
      />
    )
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="w-60 shrink-0 border-e border-border/60">
        <FileTree
          target={target}
          chatScoped={Boolean(chatID)}
          selectedPath={selectedFile}
          onSelectFile={open}
        />
      </div>
      <div className="min-w-0 flex-1">
        <FileViewer target={target} path={selectedFile} />
      </div>
    </div>
  )
}
