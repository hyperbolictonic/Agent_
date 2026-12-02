import { PanelLeftOpenIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLayoutStore } from '@/stores/layout-store'
import { FileTree, type TreeTarget } from './file-tree'
import { FileViewer } from './file-viewer'

/** The tools column needs this much room before the viewer joins the tree. */
const VIEWER_MIN_TOOL_WIDTH = 560

interface ExplorerProps {
  target: TreeTarget
  chatScoped: boolean
  selectedFile: string | null
  onSelectFile: (path: string) => void
}

/** 3.1 and 3.2 side by side; 3.1 can fold away to give the viewer the width. */
function WideExplorer({
  target,
  chatScoped,
  selectedFile,
  onSelectFile
}: ExplorerProps): React.JSX.Element {
  const [treeOpen, setTreeOpen] = useState(true)

  return (
    <div className="flex h-full min-h-0">
      {treeOpen ? (
        <div className="w-60 shrink-0 border-e border-border/60">
          <FileTree
            target={target}
            chatScoped={chatScoped}
            selectedPath={selectedFile}
            onSelectFile={onSelectFile}
            onCollapse={() => setTreeOpen(false)}
          />
        </div>
      ) : (
        <div className="flex w-7 shrink-0 flex-col items-center border-e border-border/60 pt-1.5">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Show files"
            aria-expanded={false}
            onClick={() => setTreeOpen(true)}
          >
            <PanelLeftOpenIcon />
          </Button>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <FileViewer target={target} path={selectedFile} />
      </div>
    </div>
  )
}

/** Too narrow for 3.2 beside 3.1: the viewer sits under the tree instead. */
function StackedExplorer({
  target,
  chatScoped,
  selectedFile,
  onSelectFile
}: ExplorerProps): React.JSX.Element {
  return (
    <div className="panel-column">
      <div className="flex min-h-0 flex-1 flex-col">
        <FileTree
          target={target}
          chatScoped={chatScoped}
          selectedPath={selectedFile}
          onSelectFile={onSelectFile}
        />
      </div>
      {selectedFile ? (
        <div className="h-2/5 min-h-0 shrink-0 border-t border-border/60">
          <FileViewer target={target} path={selectedFile} />
        </div>
      ) : null}
    </div>
  )
}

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
  const toolWidth = useLayoutStore((state) => state.toolWidth)

  const target = useMemo<TreeTarget | null>(() => {
    if (chatID) return { chatID }
    if (botID) return { botID }
    return null
  }, [botID, chatID])

  if (!target) {
    return <p className="p-3 text-xs text-muted-foreground">No agent selected.</p>
  }

  const props: ExplorerProps = {
    target,
    chatScoped: Boolean(chatID),
    selectedFile,
    onSelectFile: selectFile
  }

  return toolWidth < VIEWER_MIN_TOOL_WIDTH ? (
    <StackedExplorer {...props} />
  ) : (
    <WideExplorer {...props} />
  )
}
