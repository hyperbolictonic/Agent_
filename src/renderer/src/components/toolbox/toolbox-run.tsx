import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { ToolDetail, ToolRunResult } from '../../../../shared/tool-types'
import { FieldLabel, HintText, LabeledField, MetaText, Row } from '@/components/common'
import { Button } from '@/components/ui/button'
import { CodeBlock, CodeBlockContent } from '@/components/ui/code-block'
import { Textarea } from '@/components/ui/textarea'
import { parseRunInput } from './toolbox-form'

/** Success, failure or timeout as text, never as colour alone. */
function statusLabel(result: ToolRunResult): string {
  if (result.timedOut) return label('toolbox.timedOut')
  return result.ok ? label('toolbox.succeeded') : label('toolbox.failed')
}

/** A duration in the user's locale, e.g. "1,024 ms". */
function durationLabel(durationMs: number): string {
  return new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: 'millisecond',
    maximumFractionDigits: 0
  }).format(durationMs)
}

/** One labelled stream, bounded and focusable; empty reads its own sentence. */
function StreamBlock({
  id,
  labelText,
  emptyText,
  value
}: {
  id: string
  labelText: string
  emptyText: string
  value: string
}): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <FieldLabel id={id}>{labelText}</FieldLabel>
      {value === '' ? (
        <MetaText>{emptyText}</MetaText>
      ) : (
        <CodeBlock size="sm">
          <CodeBlockContent aria-labelledby={id} className="max-h-48">
            {value}
          </CodeBlockContent>
        </CodeBlock>
      )}
    </div>
  )
}

/** One run record: status, version, hash, timing, exit code and both streams. */
function RunResult({
  heading,
  result,
  id
}: {
  heading: string
  result: ToolRunResult
  id: string
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
      <h4 className="text-xs font-medium">{heading}</h4>
      <MetaText as="div" className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>{statusLabel(result)}</span>
        <span>{`v${result.version}`}</span>
        <span className="break-all font-mono">{result.hash}</span>
        <span>
          {label('toolbox.started')}: {new Date(result.startedAt).toLocaleString()}
        </span>
        <span>
          {label('toolbox.exitCode')}:{' '}
          {result.exitCode === null ? label('toolbox.unavailable') : result.exitCode}
        </span>
        <span>
          {label('toolbox.duration')}: {durationLabel(result.durationMs)}
        </span>
        {result.truncated ? (
          <span className="text-destructive">{label('toolbox.truncated')}</span>
        ) : null}
      </MetaText>
      <StreamBlock
        id={`${id}-stdout`}
        labelText={label('toolbox.stdout')}
        emptyText={label('toolbox.emptyStdout')}
        value={result.stdout}
      />
      <StreamBlock
        id={`${id}-stderr`}
        labelText={label('toolbox.stderr')}
        emptyText={label('toolbox.emptyStderr')}
        value={result.stderr}
      />
    </div>
  )
}

/**
 * The explicit run action: validated JSON in, then the page-owned run state.
 * Input text is local to the selected tool; pending and results live above.
 */
export function ToolboxRun({
  tool,
  pending,
  results,
  error,
  onRun
}: {
  tool: ToolDetail
  pending: boolean
  results: ToolRunResult[]
  error: string | null
  onRun: (input: unknown) => void
}): React.JSX.Element {
  const [text, setText] = useState('{}')
  const parsed = parseRunInput(text)
  const archived = tool.manifest.archivedAt !== null
  const errorID = `toolbox-run-error-${tool.manifest.id}`
  const latest = results[0] ?? null

  const run = (): void => {
    if (pending || archived || !parsed.ok) return
    onRun(parsed.value)
  }

  return (
    <section
      aria-label={label('toolbox.runSection')}
      className="flex flex-col gap-3 border-t border-border/60 pt-4"
    >
      <FieldLabel as="h3">{label('toolbox.runSection')}</FieldLabel>
      <LabeledField label={label('toolbox.runInput')} as="label">
        <Textarea
          id="toolbox-run-input"
          className="max-h-40 min-h-16 font-mono text-xs"
          value={text}
          disabled={pending}
          spellCheck={false}
          aria-invalid={!parsed.ok || undefined}
          aria-describedby={!parsed.ok ? errorID : undefined}
          onChange={(event) => setText(event.target.value)}
        />
      </LabeledField>
      {!parsed.ok ? (
        <div id={errorID}>
          <HintText tone="danger" className="p-0">
            {label('toolbox.invalidRunInput')}
          </HintText>
        </div>
      ) : null}
      {archived ? <HintText className="p-0">{label('toolbox.archivedHint')}</HintText> : null}
      <Row wrap>
        <Button onClick={run} disabled={pending || archived || !parsed.ok}>
          {pending ? label('toolbox.running') : label('toolbox.run')}
        </Button>
        <span aria-live="polite">
          <MetaText>
            {pending ? label('toolbox.running') : latest ? statusLabel(latest) : ''}
          </MetaText>
        </span>
      </Row>
      {error ? (
        <div role="alert">
          <HintText tone="danger" className="p-0">
            {error}
          </HintText>
        </div>
      ) : null}
      {results.map((result, index) => (
        <RunResult
          key={`${result.startedAt}-${index}`}
          id={`${tool.manifest.id}-run-${index}`}
          heading={index === 0 ? label('toolbox.latestRun') : label('toolbox.previousRun')}
          result={result}
        />
      ))}
    </section>
  )
}
