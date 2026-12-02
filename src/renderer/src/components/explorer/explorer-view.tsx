import { PanelLeftOpenIcon } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Grow } from '@/components/common'
import { Button } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import { useLayoutStore } from '@/stores/layout-store'
import type { GitChange } from '../../../../shared/git'
import { FileTree, type ExplorerMode, type TreeTarget } from './file-tree'
import { FileViewer } from './file-viewer'
import { useWorkspaceChanges, type WorkspaceChangesResult } from './use-workspace-changes'

/** The tools column needs this much room before the viewer joins the tree. */
const VIEWER_MIN_TOOL_WIDTH = 560

interface ExplorerProps {
  target: TreeTarget
  selectedFile: string | null
  selectedStatus?: GitChange['status']
  diffRequest: { path: string; nonce: number } | null
  statuses: Record<string, GitChange['status']>
  changes: WorkspaceChangesResult
  mode: ExplorerMode
  onMode: (mode: ExplorerMode) => void
  onSelectFile: (path: string) => void
  onSelectChanged: (path: string) => void
}

/** 3.1 and 3.2 side by side; 3.1 can fold away to give the viewer the width. */
function WideExplorer({
  target,
  selectedFile,
  selectedStatus,
  diffRequest,
  statuses,
  changes,
  mode,
  onMode,
  onSelectFile,
  onSelectChanged
}: ExplorerProps): React.JSX.Element {
  const [treeOpen, setTreeOpen] = useState(true)

  return (
    <div className="flex h-full min-h-0">
      {treeOpen ? (
        <div className="w-60 shrink-0 border-e border-border/60">
          <FileTree
            target={target}
            selectedPath={selectedFile}
            statuses={statuses}
            changes={changes}
            mode={mode}
            onMode={onMode}
            onSelectFile={onSelectFile}
            onSelectChanged={onSelectChanged}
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
      <Grow as="div">
        <FileViewer
          target={target}
          path={selectedFile}
          status={selectedStatus}
          diffRequest={diffRequest}
        />
      </Grow>
    </div>
  )
}

/** Too narrow for 3.2 beside 3.1: the viewer sits under the tree instead. */
function StackedExplorer({
  target,
  selectedFile,
  selectedStatus,
  diffRequest,
  statuses,
  changes,
  mode,
  onMode,
  onSelectFile,
  onSelectChanged
}: ExplorerProps): React.JSX.Element {
  const split = useLayoutStore((state) => state.explorerSplit)
  const setSplit = useLayoutStore((state) => state.setExplorerSplit)

  const tree = (
    <FileTree
      target={target}
      selectedPath={selectedFile}
      statuses={statuses}
      changes={changes}
      mode={mode}
      onMode={onMode}
      onSelectFile={onSelectFile}
      onSelectChanged={onSelectChanged}
    />
  )
  const viewer = selectedFile ? (
    <FileViewer
      target={target}
      path={selectedFile}
      status={selectedStatus}
      diffRequest={diffRequest}
    />
  ) : null

  // No file means the tree owns the whole column; a file brings the split.
  if (!viewer) {
    return (
      <div className="panel-column">
        <div className="flex min-h-0 flex-1 flex-col">{tree}</div>
      </div>
    )
  }

  return (
    <ResizablePanelGroup
      orientation="vertical"
      className="min-h-0"
      defaultLayout={{ tree: split, viewer: 100 - split }}
      onLayoutChanged={(layout) => {
        if (typeof layout.tree === 'number') setSplit(layout.tree)
      }}
    >
      <ResizablePanel id="tree" minSize={120} className="min-h-0">
        {tree}
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel id="viewer" minSize={120} className="min-h-0">
        {viewer}
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

/**
 * Browse the active agent or chat workspace, switch to git's changed files, and
 * read the selected file or its working-tree diff.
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
  const [mode, setMode] = useState<ExplorerMode>('files')
  const [diffRequest, setDiffRequest] = useState<{ path: string; nonce: number } | null>(null)

  const target = useMemo<TreeTarget | null>(() => {
    if (chatID) return { chatID }
    if (botID) return { botID }
    return null
  }, [botID, chatID])

  const changes = useWorkspaceChanges(target)
  const statuses = useMemo(() => {
    const next: Record<string, GitChange['status']> = {}
    for (const file of changes.files) next[file.path] = file.status
    return next
  }, [changes.files])

  const openChanged = useCallback(
    (path: string) => {
      selectFile(path)
      setDiffRequest((current) => ({ path, nonce: (current?.nonce ?? 0) + 1 }))
    },
    [selectFile]
  )

  if (!target) {
    return <p className="p-3 text-xs text-muted-foreground">No agent selected.</p>
  }

  const props: ExplorerProps = {
    target,
    selectedFile,
    selectedStatus: selectedFile ? statuses[selectedFile] : undefined,
    diffRequest,
    statuses,
    changes,
    mode,
    onMode: setMode,
    onSelectFile: selectFile,
    onSelectChanged: openChanged
  }

  return toolWidth < VIEWER_MIN_TOOL_WIDTH ? (
    <StackedExplorer {...props} />
  ) : (
    <WideExplorer {...props} />
  )
}
