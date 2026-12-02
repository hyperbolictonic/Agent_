import { FileIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Streamdown } from 'streamdown'
import { HintText } from '@/components/common'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'
import { languageForPath } from '@/lib/file-language'
import type { FileReadResult } from '../../../../shared/workspace'
import type { TreeTarget } from './file-tree'
import { FileActions } from './file-actions'

/** The most lines the viewer renders; longer files say so instead of hanging. */
const MAX_LINES = 5000
/** Above this, tokenising or rendering costs more than it helps. */
const MAX_HIGHLIGHT_CHARS = 200_000

type Mode = 'rendered' | 'source'

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

type ReadState =
  { kind: 'loading' } | { kind: 'ready'; file: FileReadResult } | { kind: 'error'; message: string }

/** The viewer's header: the path, one-click file work, and the markdown switch. */
function ViewerHeader({
  path,
  size,
  markdown,
  mode,
  canRender,
  canAct,
  onMode
}: {
  path: string
  size?: number
  markdown: boolean
  mode: Mode
  canRender: boolean
  canAct: boolean
  onMode: (mode: Mode) => void
}): React.JSX.Element {
  const active: Mode = canRender ? mode : 'source'
  const title = size === undefined ? path : `${path} · ${formatBytes(size)}`

  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/60 px-3">
      <span className="min-w-0 truncate text-xs text-muted-foreground" title={title}>
        {path}
      </span>
      <div className="ms-auto flex shrink-0 items-center gap-1">
        {canAct ? <FileActions path={path} /> : null}
        {markdown ? (
          <div
            role="group"
            aria-label="Markdown view"
            className="flex items-center gap-0.5 rounded-md bg-muted p-0.5"
          >
            {(['rendered', 'source'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={active === option}
                disabled={option === 'rendered' && !canRender}
                onClick={() => onMode(option)}
                className={`rounded px-1.5 py-0.5 text-[11px] capitalize disabled:opacity-50 ${
                  active === option
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Placeholder while no file is selected. */
function EmptyViewer(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <FileIcon className="size-5 text-muted-foreground" />
      <p className="text-xs text-muted-foreground">Select a file to view it here.</p>
    </div>
  )
}

/** The selected workspace file, read through the workspace port. */
export function FileViewer({
  target,
  path
}: {
  target: TreeTarget
  path: string | null
}): React.JSX.Element {
  const key = path ? `${'chatID' in target ? target.chatID : target.botID}:${path}` : null
  const [result, setResult] = useState<{ key: string; state: ReadState } | null>(null)
  const [view, setView] = useState<{ path: string; mode: Mode } | null>(null)

  useEffect(() => {
    if (!path || !key) return
    let active = true
    void window.api
      .readFile({ ...target, path })
      .then((file) => {
        if (active) setResult({ key, state: { kind: 'ready', file } })
      })
      .catch((cause: unknown) => {
        if (!active) return
        setResult({
          key,
          state: {
            kind: 'error',
            message: cause instanceof Error ? cause.message : String(cause)
          }
        })
      })
    return () => {
      active = false
    }
  }, [key, path, target])

  if (!path || !key) return <EmptyViewer />

  // Loading is derived: a path with no matching result yet is still in flight.
  const state: ReadState | null = result?.key === key ? result.state : null
  const file = state?.kind === 'ready' ? state.file : null
  const text = file?.text ?? null
  const markdown = languageForPath(path) === 'markdown'
  const canRender = markdown && text !== null && text.length <= MAX_HIGHLIGHT_CHARS
  const mode = view && view.path === path ? view.mode : 'rendered'

  return (
    <div className="panel-column">
      <ViewerHeader
        path={path}
        size={file?.size}
        markdown={markdown}
        mode={mode}
        canRender={canRender}
        canAct={text !== null}
        onMode={(next) => setView({ path, mode: next })}
      />
      <div className="pane-fill overflow-auto">
        {state === null || state?.kind === 'loading' ? (
          <div className="p-3">
            <HintText>Loading…</HintText>
          </div>
        ) : null}
        {state?.kind === 'error' ? (
          <div className="p-3">
            <HintText tone="danger">{state.message}</HintText>
          </div>
        ) : null}
        {file?.binary ? (
          <div className="p-3">
            <HintText>Binary file — no text preview.</HintText>
          </div>
        ) : null}
        {text !== null && canRender && mode === 'rendered' ? (
          <div className="min-w-0 px-4 py-3 text-sm leading-relaxed">
            <Streamdown>{text}</Streamdown>
          </div>
        ) : null}
        {text !== null && !(canRender && mode === 'rendered') ? (
          <FileText text={text} path={path} truncated={file?.truncated ?? false} />
        ) : null}
      </div>
    </div>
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
