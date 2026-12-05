import { label } from '../../../../shared/labels'
import type { ToolSummary } from '../../../../shared/tool-types'
import { FieldLabel, HintText, LabeledField, Row, Stack, Title } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { categoryLabel } from './toolbox-taxonomy'
import type { ToolCheckState, ToolOverrideState } from './use-tool-check'

/** How many close matches the create dialog shows before the override. */
const SHOWN_MATCHES = 3

/** One close match: what it is, and the action that opens it instead. */
function SimilarMatch({
  summary,
  onOpen
}: {
  summary: ToolSummary
  onOpen: (id: string) => void
}): React.JSX.Element {
  return (
    <li className="flex min-w-0 items-start justify-between gap-3 rounded-lg border border-border/60 px-2 py-1.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <Title truncate>{summary.name}</Title>
        <Row wrap className="gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span>{categoryLabel(summary.category)}</span>
          {summary.tags.length > 0 ? (
            <span className="truncate">{summary.tags.join(', ')}</span>
          ) : null}
        </Row>
      </div>
      <Button variant="outline" size="sm" onClick={() => onOpen(summary.id)}>
        {label('toolbox.similar.open')}
      </Button>
    </li>
  )
}

/** The verdict sentence above the matches and the override block. */
function VerdictLine({ verdict }: { verdict: 'reuse' | 'ambiguous' | 'new' }): React.JSX.Element {
  const text =
    verdict === 'new'
      ? label('toolbox.similar.none')
      : verdict === 'reuse'
        ? label('toolbox.similar.reuse')
        : label('toolbox.similar.ambiguous')
  return (
    <div role="status">
      <HintText className="p-0">{text}</HintText>
    </div>
  )
}

/** The checkbox and the reason that make a deliberate duplicate auditable. */
function OverrideFields({ override }: { override: ToolOverrideState }): React.JSX.Element {
  const missingReason = override.enabled && override.reason.trim() === ''
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-2">
      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={override.enabled}
          className="mt-0.5 size-4 shrink-0 accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onChange={(event) => override.setEnabled(event.target.checked)}
        />
        <span className="font-medium">{label('toolbox.similar.override')}</span>
      </label>
      <Stack gap={1}>
        <LabeledField as="label" label={label('toolbox.similar.overrideReason')}>
          <Input
            id="toolbox-override-reason"
            value={override.reason}
            autoComplete="off"
            aria-required={override.enabled || undefined}
            aria-invalid={missingReason || undefined}
            onChange={(event) => override.setReason(event.target.value)}
          />
        </LabeledField>
        <HintText className="p-0">{label('toolbox.similar.overrideHint')}</HintText>
      </Stack>
    </div>
  )
}

/**
 * What the toolbox already has under this name: the matches, an Open action
 * for each, and the override that lets a different tool be created anyway.
 * @primitive Similar-tools panel for the create dialog.
 */
export function ToolboxSimilar({
  state,
  override,
  onRetry,
  onOpen
}: {
  state: ToolCheckState
  override: ToolOverrideState
  onRetry: () => void
  onOpen: (id: string) => void
}): React.JSX.Element | null {
  if (state.status === 'idle') return null
  if (state.status === 'checking') {
    return (
      <Stack as="section" gap={2}>
        <FieldLabel as="h3">{label('toolbox.similar.title')}</FieldLabel>
        <div role="status">
          <HintText className="p-0">{label('toolbox.similar.checking')}</HintText>
        </div>
      </Stack>
    )
  }
  if (state.status === 'error') {
    return (
      <Stack as="section" gap={2}>
        <FieldLabel as="h3">{label('toolbox.similar.title')}</FieldLabel>
        <Row wrap>
          <HintText className="p-0" tone="danger">
            {label('toolbox.similar.failed')}
          </HintText>
          <Button variant="outline" size="sm" onClick={onRetry}>
            {label('toolbox.retry')}
          </Button>
        </Row>
      </Stack>
    )
  }
  const { verdict, matches } = state.check
  return (
    <Stack as="section" gap={2}>
      <FieldLabel as="h3">{label('toolbox.similar.title')}</FieldLabel>
      <VerdictLine verdict={verdict} />
      {verdict !== 'new' && matches.length > 0 ? (
        <Stack as="ul" gap={1}>
          {matches.slice(0, SHOWN_MATCHES).map((match) => (
            <SimilarMatch key={match.summary.id} summary={match.summary} onOpen={onOpen} />
          ))}
        </Stack>
      ) : null}
      {override.required ? <OverrideFields override={override} /> : null}
    </Stack>
  )
}
