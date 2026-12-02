import { FileIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HintText } from '@/components/common'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'
import { languageForPath } from '@/lib/file-language'
import type { FileReadResult } from '../../../../shared/workspace'
import type { TreeTarget } from './file-tree'

/** The most lines the viewer renders; longer files say so instead of hanging. */
const MAX_LINES = 5000

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

type ReadState =
  { kind: 'loading' } | { kind: 'ready'; file: FileReadResult } | { kind: 'error'; message: string }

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

  // Loading is derived: a path with no matching result yet is still in flight.
  const state: ReadState | null = key && result?.key === key ? result.state : null

  if (!path || !key) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <FileIcon className="size-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">Select a file to view it here.</p>
      </div>
    )
  }

  return (
    <div className="panel-column">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/60 px-3">
        <span className="min-w-0 truncate text-xs text-muted-foreground" title={path}>
          {path}
        </span>
        {state?.kind === 'ready' ? (
          <span className="ms-auto shrink-0 meta-copy">{formatBytes(state.file.size)}</span>
        ) : null}
      </div>
      <div className="pane-fill overflow-auto">
        {state === null || state.kind === 'loading' ? (
          <div className="p-3">
            <HintText>Loading…</HintText>
          </div>
        ) : null}
        {state?.kind === 'error' ? (
          <div className="p-3">
            <HintText tone="danger">{state.message}</HintText>
          </div>
        ) : null}
        {state?.kind === 'ready' && state.file.binary ? (
          <div className="p-3">
            <HintText>Binary file — no text preview.</HintText>
          </div>
        ) : null}
        {state?.kind === 'ready' && state.file.text !== null ? (
          <FileText text={state.file.text} path={path} truncated={state.file.truncated} />
        ) : null}
      </div>
    </div>
  )
}

/** Above this, tokenising costs more than it helps; plain text is shown. */
const MAX_HIGHLIGHT_CHARS = 200_000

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
