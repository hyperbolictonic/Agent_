import { ArrowLeftIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { ToolDetail, ToolManifest, ToolSummary } from '../../../../shared/tool-types'
import { PageColumn, PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useToolboxStore } from '@/stores/toolbox-store'
import { ToolboxArchiveDialog } from './toolbox-archive-dialog'
import { ToolboxDetail } from './toolbox-detail'
import { ToolboxDialog } from './toolbox-dialog'
import {
  useToolboxConfirm,
  useNarrow,
  usePendingFocus,
  useToolboxNavigation,
  type ConfirmFlow
} from './toolbox-flow'
import { ToolboxList, type ToolboxListProps } from './toolbox-list'
import { filterTools } from './toolbox-taxonomy'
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

/** The list pane: visible at every width, and the only pane below 960px. */
function ToolboxListPane(props: ToolboxListProps): React.JSX.Element {
  const selected = props.toolbox.selectedID !== null
  return (
    <div
      className={cn(
        'flex min-h-0 w-full flex-col border-border/60 min-[960px]:w-[360px] min-[960px]:shrink-0 min-[960px]:border-r',
        selected && 'hidden min-[960px]:flex'
      )}
    >
      <ToolboxList {...props} />
    </div>
  )
}

/** The detail pane: Back below 960px, then the detail itself. */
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
      className={cn('flex min-h-0 min-w-0 flex-1 flex-col', !selected && 'hidden min-[960px]:flex')}
    >
      <div className="flex shrink-0 items-center px-6 pt-4 min-[960px]:hidden">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeftIcon />
          {label('toolbox.back')}
        </Button>
      </div>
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

/** The two panes: the list and the detail, each owning its own scrolling. */
function ToolboxBody({
  toolbox,
  runs,
  visible,
  query,
  category,
  rowRefs,
  headingRef,
  editRef,
  restoreRef,
  onQueryChange,
  onCategoryChange,
  onToggleArchived,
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
  toolbox: Toolbox
  runs: ToolRuns
  visible: ToolSummary[]
  query: string
  category: string
  rowRefs: React.RefObject<Map<string, HTMLButtonElement>>
  headingRef: React.RefObject<HTMLHeadingElement | null>
  editRef: React.RefObject<HTMLButtonElement | null>
  restoreRef: React.RefObject<HTMLButtonElement | null>
  onQueryChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onToggleArchived: () => void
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
    <div className="flex min-h-0 flex-1">
      <ToolboxListPane
        toolbox={toolbox}
        visible={visible}
        query={query}
        category={category}
        rowRefs={rowRefs}
        onQueryChange={onQueryChange}
        onCategoryChange={onCategoryChange}
        onToggleArchived={onToggleArchived}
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
  onSaved
}: {
  createOpen: boolean
  editing: ToolDetail | null
  toolbox: Toolbox
  confirm: ConfirmFlow
  onClose: () => void
  onSaved: (manifest: ToolManifest) => void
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

/** The list/detail page: selection, responsive panes, dialogs and focus. */
export function ToolboxManager(): React.JSX.Element {
  const toolbox = useToolbox()
  const narrow = useNarrow()
  const createOpen = useToolboxStore((state) => state.createOpen)
  const setCreateOpen = useToolboxStore((state) => state.setCreateOpen)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const rowRefs = useRef(new Map<string, HTMLButtonElement>())
  const newToolRef = useRef<HTMLButtonElement | null>(null)
  const editRef = useRef<HTMLButtonElement | null>(null)
  const restoreRef = useRef<HTMLButtonElement | null>(null)
  const requestFocus = usePendingFocus(headingRef, rowRefs, newToolRef, editRef, restoreRef)
  const navigation = useToolboxNavigation(toolbox, narrow, requestFocus)
  const runs = useToolRuns(toolbox.selectedID)
  const visible = filterTools(toolbox.tools ?? [], toolbox.includeArchived, query, category)
  const confirm = useToolboxConfirm(toolbox, visible, query, category, requestFocus)
  const editing = editOpen ? toolbox.detail : null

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

  return (
    <PageColumn>
      <ToolboxHeader newToolRef={newToolRef} onNew={() => setCreateOpen(true)} />
      <ToolboxBody
        toolbox={toolbox}
        runs={runs}
        visible={visible}
        query={query}
        category={category}
        rowRefs={rowRefs}
        headingRef={headingRef}
        editRef={editRef}
        restoreRef={restoreRef}
        onQueryChange={setQuery}
        onCategoryChange={setCategory}
        onToggleArchived={() => toolbox.setIncludeArchived(!toolbox.includeArchived)}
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
      />
    </PageColumn>
  )
}
