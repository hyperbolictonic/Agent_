import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { ToolDetail, ToolManifest } from '../../../../shared/tool-types'
import { PageColumn, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useToolboxStore } from '@/stores/toolbox-store'
import { ToolboxArchiveDialog } from './toolbox-archive-dialog'
import { ToolboxDetail } from './toolbox-detail'
import { ToolboxDetailBack } from './toolbox-detail-states'
import { ToolboxDialog } from './toolbox-dialog'
import {
  isNarrowSplit,
  useToolboxConfirm,
  useToolboxFilters,
  usePendingFocus,
  useToolboxNavigation,
  type ConfirmFlow
} from './toolbox-flow'
import { ToolboxList, type ToolboxFilterProps, type ToolboxListProps } from './toolbox-list'
import { useToolbox, useToolRuns, type Toolbox, type ToolRuns } from './use-toolbox'

/** The page header: sidebar toggle, title, and the shared New tool action. */
function ToolboxHeader({
  newToolRef,
  onNew
}: {
  newToolRef: React.RefObject<HTMLButtonElement | null>
  onNew: () => void
}): React.JSX.Element {
  return (
    <PageHeader title={label('toolbox.title')} description={label('toolbox.description')}>
      <Button ref={newToolRef} onClick={onNew}>
        {label('toolbox.new')}
      </Button>
    </PageHeader>
  )
}

/**
 * The list pane: at every width in the single-pane layout, and the fixed-width
 * left pane once its container has room for both.
 */
function ToolboxListPane(props: ToolboxListProps): React.JSX.Element {
  const selected = props.toolbox.selectedID !== null
  return (
    <div
      className={cn(
        'flex min-h-0 w-full flex-col border-border/60',
        '@min-[860px]:w-[360px] @min-[860px]:shrink-0 @min-[860px]:border-r',
        selected && 'hidden @min-[860px]:flex'
      )}
    >
      <ToolboxList {...props} />
    </div>
  )
}

/** The detail pane: Back while its container is narrow, then the detail itself. */
function ToolboxDetailPane({
  toolbox,
  runs,
  headingRef,
  editRef,
  restoreRef,
  onBack,
  onEdit,
  onArchive,
  onRestore,
  onRefresh,
  onRetry
}: {
  toolbox: Toolbox
  runs: ToolRuns
  headingRef: React.RefObject<HTMLHeadingElement | null>
  editRef: React.RefObject<HTMLButtonElement | null>
  restoreRef: React.RefObject<HTMLButtonElement | null>
  onBack: () => void
  onEdit: () => void
  onArchive: () => void
  onRestore: () => void
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  const selected = toolbox.selectedID !== null
  const summary = toolbox.tools?.find((tool) => tool.id === toolbox.selectedID) ?? null
  return (
    <div
      className={cn(
        'flex min-h-0 min-w-0 flex-1 flex-col',
        !selected && 'hidden @min-[860px]:flex'
      )}
    >
      <ToolboxDetailBack text={label('toolbox.back')} onBack={onBack} />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        <ToolboxDetail
          selectedID={toolbox.selectedID}
          summary={summary}
          detail={toolbox.detail}
          loading={toolbox.detailLoading}
          error={toolbox.detailError}
          errorMessage={toolbox.detailErrorMessage}
          runPending={runs.pending(toolbox.selectedID)}
          runResults={runs.results(toolbox.selectedID)}
          runError={runs.error(toolbox.selectedID)}
          onRun={(input) => {
            const id = toolbox.selectedID
            if (id !== null) void runs.run(id, input)
          }}
          headingRef={headingRef}
          editButtonRef={editRef}
          restoreButtonRef={restoreRef}
          onEdit={onEdit}
          onArchive={onArchive}
          onRestore={onRestore}
          onRefresh={onRefresh}
          onRetry={onRetry}
        />
      </div>
    </div>
  )
}

/**
 * The two panes: the list and the detail, each owning its own scrolling. The
 * split follows this element's width, not the window's, so it collapses the
 * same way in Settings as it does on the full-width page.
 */
function ToolboxBody({
  splitRef,
  toolbox,
  runs,
  filters,
  rowRefs,
  headingRef,
  editRef,
  restoreRef,
  onSelect,
  onBack,
  onListRetry,
  onDetailRetry,
  onRefresh,
  onNew,
  onEdit,
  onArchive,
  onRestore
}: {
  splitRef: React.RefObject<HTMLDivElement | null>
  toolbox: Toolbox
  runs: ToolRuns
  filters: ToolboxFilterProps
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  headingRef: React.RefObject<HTMLHeadingElement | null>
  editRef: React.RefObject<HTMLButtonElement | null>
  restoreRef: React.RefObject<HTMLButtonElement | null>
  onSelect: (id: string) => void
  onBack: () => void
  onListRetry: () => void
  onDetailRetry: () => void
  onRefresh: () => void
  onNew: () => void
  onEdit: () => void
  onArchive: () => void
  onRestore: () => void
}): React.JSX.Element {
  return (
    <div ref={splitRef} className="@container flex min-h-0 flex-1">
      <ToolboxListPane
        {...filters}
        toolbox={toolbox}
        rowRefs={rowRefs}
        onSelect={onSelect}
        onRetry={onListRetry}
        onNew={onNew}
      />
      <ToolboxDetailPane
        toolbox={toolbox}
        runs={runs}
        headingRef={headingRef}
        editRef={editRef}
        restoreRef={restoreRef}
        onBack={onBack}
        onEdit={onEdit}
        onArchive={onArchive}
        onRestore={onRestore}
        onRefresh={onRefresh}
        onRetry={onDetailRetry}
      />
    </div>
  )
}

/** The create/edit dialog and the archive/restore confirmation. */
function ToolboxDialogs({
  createOpen,
  editing,
  toolbox,
  confirm,
  onClose,
  onSaved,
  onOpenMatch
}: {
  createOpen: boolean
  editing: ToolDetail | null
  toolbox: Toolbox
  confirm: ConfirmFlow
  onClose: () => void
  onSaved: (manifest: ToolManifest) => void
  onOpenMatch: (id: string) => void
}): React.JSX.Element {
  return (
    <>
      {createOpen || editing ? (
        <ToolboxDialog
          key={editing ? editing.manifest.id : 'create'}
          open
          editing={editing}
          onClose={onClose}
          onCreate={toolbox.create}
          onUpdate={toolbox.update}
          onSaved={onSaved}
          onOpenMatch={onOpenMatch}
        />
      ) : null}
      {confirm.mode ? (
        <ToolboxArchiveDialog
          mode={confirm.mode}
          name={toolbox.detail?.manifest.name ?? toolbox.selectedID ?? label('toolbox.title')}
          pending={confirm.pending}
          error={confirm.error}
          onConfirm={confirm.confirm}
          onClose={confirm.close}
        />
      ) : null}
    </>
  )
}

/** An approved tool must appear in the list and an approved version must
 * refresh the open detail; the mount run already loads both, so the first token
 * value is skipped. */
function useWorkspaceRefresh(
  refreshToken: number,
  refresh: () => Promise<unknown>,
  reloadDetail: () => void
): void {
  const seenToken = useRef(refreshToken)
  useEffect(() => {
    if (seenToken.current === refreshToken) return
    seenToken.current = refreshToken
    void refresh().then(reloadDetail)
  }, [refreshToken, refresh, reloadDetail])
}

/** The workspace's props: its New tool button, and the refresh token. */
interface ToolboxWorkspaceProps {
  newToolRef: React.RefObject<HTMLButtonElement | null>
  refreshToken?: number
}

/**
 * The Toolbox itself: list, detail, dialogs and focus, with no page header.
 * Both its homes (Settings and the optional shortcut view) render this, and
 * pass their own New tool button so a disappearing row can hand focus back.
 * A changed `refreshToken` re-reads the list and the open detail.
 */
export function ToolboxWorkspace({
  newToolRef,
  refreshToken = 0
}: ToolboxWorkspaceProps): React.JSX.Element {
  const toolbox = useToolbox()
  const setCreateOpen = useToolboxStore((state) => state.setCreateOpen)
  const createOpen = useToolboxStore((state) => state.createOpen)
  const [editOpen, setEditOpen] = useState(false)
  const splitRef = useRef<HTMLDivElement | null>(null)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const rowRefs = useRef(new Map<string, HTMLButtonElement>())
  const editRef = useRef<HTMLButtonElement | null>(null)
  const restoreRef = useRef<HTMLButtonElement | null>(null)
  const requestFocus = usePendingFocus(headingRef, rowRefs, newToolRef, editRef, restoreRef)
  const navigation = useToolboxNavigation(toolbox, () => isNarrowSplit(splitRef), requestFocus)
  const runs = useToolRuns(toolbox.selectedID)
  const filters = useToolboxFilters(toolbox)
  const confirm = useToolboxConfirm(
    toolbox,
    filters.visible,
    filters.query,
    filters.category,
    filters.tags,
    requestFocus
  )
  const editing = editOpen ? toolbox.detail : null
  useWorkspaceRefresh(refreshToken, toolbox.refresh, toolbox.reloadDetail)

  const closeDialogs = (): void => {
    setCreateOpen(false)
    setEditOpen(false)
  }

  const onSaved = (manifest: ToolManifest): void => {
    closeDialogs()
    // Select first, then queue the focus target for that id: the heading left
    // over from the previous tool must never consume it.
    void toolbox.refresh().then(() => {
      toolbox.select(manifest.id)
      requestFocus({ kind: 'heading', id: manifest.id })
    })
  }

  const openMatch = (id: string): void => {
    closeDialogs()
    navigation.select(id)
  }

  return (
    <>
      <ToolboxBody
        splitRef={splitRef}
        toolbox={toolbox}
        runs={runs}
        filters={filters}
        rowRefs={rowRefs}
        headingRef={headingRef}
        editRef={editRef}
        restoreRef={restoreRef}
        onSelect={navigation.select}
        onBack={navigation.back}
        onListRetry={() => void toolbox.refresh()}
        onDetailRetry={() => toolbox.reloadDetail()}
        onRefresh={() => void toolbox.refresh().then(() => toolbox.reloadDetail())}
        onNew={() => setCreateOpen(true)}
        onEdit={() => setEditOpen(true)}
        onArchive={() => confirm.open('archive')}
        onRestore={() => confirm.open('restore')}
      />
      <ToolboxDialogs
        createOpen={createOpen}
        editing={editing}
        toolbox={toolbox}
        confirm={confirm}
        onClose={closeDialogs}
        onSaved={onSaved}
        onOpenMatch={openMatch}
      />
    </>
  )
}

/** The optional far-left shortcut view: the page header over the workspace. */
export function ToolboxManager(): React.JSX.Element {
  const setCreateOpen = useToolboxStore((state) => state.setCreateOpen)
  const newToolRef = useRef<HTMLButtonElement | null>(null)

  return (
    <PageColumn>
      <ToolboxHeader newToolRef={newToolRef} onNew={() => setCreateOpen(true)} />
      <ToolboxWorkspace newToolRef={newToolRef} />
    </PageColumn>
  )
}
