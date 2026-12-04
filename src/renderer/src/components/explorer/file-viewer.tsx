import { FileIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Streamdown } from 'streamdown'
import { DiffView, HintText, SelectionQuote } from '@/components/common'
import { AudioView, ImageView, TableView, VideoView } from '@/components/viewer'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'
import { parseDelimited } from '@/lib/delimited'
import { fileKind, isMediaKind, tableDelimiter, type FileKind } from '@/lib/file-kind'
import { fileUrl } from '@/lib/file-url'
import { languageForPath } from '@/lib/file-language'
import { viewOptions, type Mode } from '@/lib/view-options'
import type { GitChange } from '../../../../shared/git'
import { FileOpenActions, OsErrorLine } from './file-open-actions'
import { PdfPane } from './pdf-pane'
import type { TreeTarget } from './target'
import { useFileDiff } from './use-file-diff'
import { useFileInfo } from './use-file-info'
import { useFileOsActions } from './use-file-open'
import { useFileRead, type ReadState } from './use-file-read'
import { ViewerHeader } from './viewer-header'

/** The most lines the viewer renders; longer files say so instead of hanging. */
const MAX_LINES = 5000
/** Above this, tokenising or rendering costs more than it helps. */
const MAX_HIGHLIGHT_CHARS = 200_000

/** Placeholder while no file is selected. */
function EmptyViewer(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <FileIcon className="size-5 text-muted-foreground" />
      <p className="text-xs text-muted-foreground">Select a file to view it here.</p>
    </div>
  )
}

/** The file's working-tree patch, or why there isn't one yet. */
function FileDiffBody({ diff }: { diff: ReturnType<typeof useFileDiff> }): React.JSX.Element {
  if (diff.error) {
    return (
      <div className="p-3">
        <HintText tone="danger">{diff.error}</HintText>
      </div>
    )
  }
  if (!diff.loaded || !diff.diff) {
    return (
      <div className="p-3">
        <HintText>Loading diff…</HintText>
      </div>
    )
  }
  return <DiffView diff={diff.diff} />
}

/** Images, video and audio read from the workspace URL rather than text. */
function MediaBody({
  kind,
  target,
  path
}: {
  kind: FileKind
  target: TreeTarget
  path: string
}): React.JSX.Element {
  const src = fileUrl(target, path)
  if (kind === 'image') return <ImageView src={src} alt={path} />
  if (kind === 'video') return <VideoView src={src} name={path} />
  return <AudioView src={src} name={path} />
}

/**
 * When to use: show the selected workspace file as Markdown with Rendered or
 * Source, a table with Table or Text, a media preview, or its working-tree diff.
 */
export function FileViewer({
  target,
  path,
  status,
  diffRequest
}: {
  target: TreeTarget
  path: string | null
  /** The file's working-tree status, when git reports one. */
  status?: GitChange['status']
  /** Set when a changed file is picked, so the viewer opens on its patch. */
  diffRequest?: { path: string; nonce: number } | null
}): React.JSX.Element {
  const [view, setView] = useState<{ path: string; mode: Mode; nonce: number | null } | null>(null)
  const kind = path ? fileKind(path) : 'code'
  const media = isMediaKind(kind)
  const os = useFileOsActions(target)
  // A header OS error talks about the file it failed on; drop it when the
  // selection moves on instead of showing it under a different file.
  const clearOsError = os.clearError
  useEffect(() => {
    clearOsError()
  }, [path, clearOsError])
  const state = useFileRead(target, path, !media && kind !== 'pdf')
  const text = state?.kind === 'ready' ? state.file.text : null
  const table = useMemo(
    () =>
      kind === 'table' && text !== null ? parseDelimited(text, tableDelimiter(path ?? '')) : null,
    [kind, path, text]
  )
  // PDFs get one preview and no switch, even when they are changed files.
  const options = kind === 'pdf' ? [] : viewOptions(kind, status !== undefined)
  // A pick from the Changed list asks for the patch; a later toggle wins until
  // the next pick, so the viewer never fights the user's choice.
  const intent = diffRequest && diffRequest.path === path ? diffRequest.nonce : null
  const chosen = view && view.path === path && view.nonce === intent ? view.mode : null
  const active: Mode =
    options.length === 0
      ? 'media'
      : chosen && options.some((option) => option.id === chosen)
        ? chosen
        : intent !== null && options.some((option) => option.id === 'diff')
          ? 'diff'
          : options[0].id
  const diff = useFileDiff(target, path, active === 'diff')
  const info = useFileInfo(target, kind === 'pdf' ? path : null)

  if (!path) return <EmptyViewer />

  const file = state?.kind === 'ready' ? state.file : null
  const canRender = kind === 'markdown' && text !== null && text.length <= MAX_HIGHLIGHT_CHARS

  if (kind === 'pdf') {
    return <PdfPane target={target} path={path} size={info?.size} os={os} />
  }

  return (
    <div className="panel-column">
      <ViewerHeader
        path={path}
        size={file?.size}
        options={options}
        active={active}
        canAct={text !== null && active !== 'diff' && !media}
        onMode={(mode) => setView({ path, mode, nonce: intent })}
        os={<FileOpenActions actions={os} path={path} />}
      />
      <OsErrorLine error={os.error} />
      <ViewerBody
        active={active}
        kind={kind}
        target={target}
        path={path}
        state={state}
        file={file}
        text={text}
        table={table}
        diff={diff}
        canRender={canRender}
      />
    </div>
  )
}

/** The body under the header: one branch per view kind. */
function ViewerBody({
  active,
  kind,
  target,
  path,
  state,
  file,
  text,
  table,
  diff,
  canRender
}: {
  active: Mode
  kind: FileKind
  target: TreeTarget
  path: string
  state: ReadState | null
  file: Extract<ReadState, { kind: 'ready' }>['file'] | null
  text: string | null
  table: ReturnType<typeof parseDelimited> | null
  diff: ReturnType<typeof useFileDiff>
  canRender: boolean
}): React.JSX.Element {
  const media = isMediaKind(kind)
  const waiting = active !== 'diff' && !media && (state === null || state.kind === 'loading')

  return (
    <SelectionQuote name={path}>
      <div className="pane-fill overflow-auto">
        {active === 'diff' ? <FileDiffBody diff={diff} /> : null}
        {active === 'media' ? <MediaBody kind={kind} target={target} path={path} /> : null}
        {active === 'table' && table ? <TableView table={table} /> : null}
        {waiting ? (
          <div className="p-3">
            <HintText>Loading…</HintText>
          </div>
        ) : null}
        {!media && active !== 'diff' && state?.kind === 'error' ? (
          <div className="p-3">
            <HintText tone="danger">{state.message}</HintText>
          </div>
        ) : null}
        {!media && active !== 'diff' && file?.binary ? (
          <div className="p-3">
            <HintText>Binary file — no text preview.</HintText>
          </div>
        ) : null}
        {active === 'rendered' && text !== null && canRender ? (
          <div className="min-w-0 px-4 py-3 text-sm leading-relaxed">
            <Streamdown>{text}</Streamdown>
          </div>
        ) : null}
        {active === 'source' && text !== null ? (
          <FileText text={text} path={path} truncated={file?.truncated ?? false} />
        ) : null}
      </div>
    </SelectionQuote>
  )
}

function FileText({
  text,
  path,
  truncated
}: {
  text: string
  path: string
  truncated: boolean
}): React.JSX.Element {
  const language = text.length <= MAX_HIGHLIGHT_CHARS ? (languageForPath(path) ?? 'text') : 'text'
  const lines = useHighlightedCode(text, language)
  const shown = lines.slice(0, MAX_LINES)
  const clipped = truncated || lines.length > MAX_LINES

  return (
    <div className="min-w-0 py-2 font-mono text-[11px] leading-5">
      {shown.map((line, index) => (
        <div key={index} className="flex min-w-full">
          <span className="sticky left-0 w-10 shrink-0 select-none bg-background pe-2 text-right text-muted-foreground/60">
            {index + 1}
          </span>
          <span className="whitespace-pre ps-2 pe-4">{line || ' '}</span>
        </div>
      ))}
      {clipped ? (
        <p className="px-3 py-2 meta-copy">
          Showing the first {new Intl.NumberFormat().format(shown.length)} lines.
        </p>
      ) : null}
    </div>
  )
}
