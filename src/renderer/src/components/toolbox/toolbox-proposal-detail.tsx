import { AlertTriangleIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type {
  ToolDetail,
  ToolProposal,
  ToolProposalKind,
  ToolProposalSummary
} from '../../../../shared/tool-types'
import { FieldLabel, MetaText, Title, WrapText } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Fact, Inputs } from './toolbox-detail'
import { ToolboxDetailStates, type ToolboxDetailStatesCopy } from './toolbox-detail-states'
import { ToolboxCode } from './toolbox-code'
import { formatCodeSize, kindLabel, verdictLabel } from './toolbox-proposal-format'
import { categoryLabel, runtimeLabel } from './toolbox-taxonomy'
import type { ProposalDetailError } from './use-toolbox-proposals'

/** One titled block of the proposal, ruled off from the section above it. */
function Section({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section aria-label={title} className="flex flex-col gap-2 border-t border-border/60 pt-4">
      <FieldLabel as="h3">{title}</FieldLabel>
      {children}
    </section>
  )
}

/** A warning that changes what the reviewer can decide, in words and an icon. */
function Warning({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted p-3 text-xs">
      <AlertTriangleIcon className="mt-px size-4 shrink-0 text-muted-foreground" aria-hidden />
      <WrapText role="status">{children}</WrapText>
    </div>
  )
}

/** The proposal detail's copy for the shared loading and failure states. */
const PROPOSAL_DETAIL_STATES: ToolboxDetailStatesCopy = {
  loading: label('toolbox.proposals.detailLoading'),
  missing: label('toolbox.proposals.missing'),
  missingAction: label('toolbox.proposals.refresh'),
  unreadable: label('toolbox.proposals.detailError'),
  retry: label('toolbox.retry')
}

/** Name, kind and id, above every state so focus has a stable heading. */
function DetailHeading({
  proposalID,
  name,
  kind,
  toolID,
  headingRef
}: {
  proposalID: string
  name: string
  kind: ToolProposalKind
  toolID: string
  headingRef: React.RefObject<HTMLHeadingElement | null>
}): React.JSX.Element {
  return (
    <header className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h2
          ref={headingRef}
          data-proposal-id={proposalID}
          tabIndex={-1}
          className="min-w-0 text-sm font-medium break-words outline-none"
        >
          {name}
        </h2>
        <Badge variant="outline">{kindLabel(kind)}</Badge>
      </div>
      {toolID ? (
        <p className="font-mono text-xs break-all text-muted-foreground">{toolID}</p>
      ) : null}
    </header>
  )
}

/**
 * Where the proposal lands, as one compact callout: the name and id are already
 * in the heading, so repeating them here would push the code out of view.
 */
function Destination({
  detail,
  current
}: {
  detail: ToolProposal
  current: ToolDetail | null
}): React.JSX.Element {
  const unavailable = label('toolbox.proposals.notAvailable')
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 px-3 py-2">
      <Title as="p">
        {label(
          detail.kind === 'version'
            ? 'toolbox.proposals.versionDestination'
            : 'toolbox.proposals.createDestination'
        )}
      </Title>
      {detail.description ? (
        <MetaText as="p" className="break-words">
          {detail.description}
        </MetaText>
      ) : null}
      {detail.kind === 'version' ? (
        <p className="text-[11px] text-muted-foreground">
          {label('toolbox.proposals.baseVersion')}:{' '}
          {detail.baseVersion === null ? unavailable : `v${detail.baseVersion}`} ·{' '}
          {label('toolbox.proposals.currentVersion')}:{' '}
          {current === null ? unavailable : `v${current.manifest.version}`}
        </p>
      ) : null}
    </div>
  )
}

/** The proposal's own manifest, as the facts a reviewer needs before deciding. */
function ManifestFacts({ detail }: { detail: ToolProposal }): React.JSX.Element {
  return (
    <>
      <Fact term={label('toolbox.id')} mono>
        {detail.toolID}
      </Fact>
      <Fact term={label('toolbox.category')}>{categoryLabel(detail.category)}</Fact>
      <Fact term={label('toolbox.tags')}>
        {detail.tags.length > 0 ? detail.tags.join(', ') : label('toolbox.none')}
      </Fact>
      <Fact term={label('toolbox.runtime')}>{runtimeLabel(detail.runtime)}</Fact>
      <Fact term={label('toolbox.entry')} mono>
        {detail.entry}
      </Fact>
      <Fact term={label('toolbox.output')}>
        {detail.output === 'json' ? label('toolbox.outputJson') : label('toolbox.outputText')}
      </Fact>
      <Fact term={label('toolbox.proposals.created')}>
        {new Date(detail.createdAt).toLocaleString()}
      </Fact>
      <Fact term={label('toolbox.proposals.codeSize')}>
        {formatCodeSize(new TextEncoder().encode(detail.code).length)}
      </Fact>
    </>
  )
}

/** The discovery verdict that justified this proposal, and its candidate. */
function Discovery({ detail }: { detail: ToolProposal }): React.JSX.Element {
  const overridden =
    detail.kind === 'new' && (detail.verdict === 'reuse' || detail.verdict === 'ambiguous')
  return (
    <Section title={label('toolbox.proposals.discovery')}>
      <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
        <Fact term={label('toolbox.proposals.verdict')}>{verdictLabel(detail.verdict)}</Fact>
        <Fact term={label('toolbox.proposals.score')}>
          {detail.score === null || detail.candidateID === null
            ? label('toolbox.proposals.notAvailable')
            : String(detail.score)}
        </Fact>
        <Fact term={label('toolbox.proposals.candidate')} mono>
          {detail.candidateID ?? label('toolbox.none')}
        </Fact>
      </dl>
      {overridden ? (
        <MetaText as="p" className="break-words">
          {label('toolbox.proposals.override')}
        </MetaText>
      ) : null}
    </Section>
  )
}

/** The proposal's code, with the stale-version warning directly above it. */
function ProposalCode({
  detail,
  current
}: {
  detail: ToolProposal
  current: ToolDetail | null
}): React.JSX.Element {
  const stale =
    detail.kind === 'version' &&
    detail.baseVersion !== null &&
    current !== null &&
    current.manifest.version !== detail.baseVersion
  return (
    <Section title={label('toolbox.proposals.code')}>
      {stale ? (
        <Warning>
          {label('toolbox.proposals.stale', {
            base: detail.baseVersion ?? '',
            current: current?.manifest.version ?? ''
          })}
        </Warning>
      ) : null}
      <ToolboxCode
        code={detail.code}
        runtime={detail.runtime}
        ariaLabel={label('toolbox.proposals.code')}
      />
    </Section>
  )
}

/**
 * Everything a reviewer needs about one pending proposal: where it lands, the
 * full code, why the agent proposed it, its manifest and inputs, the discovery
 * check, and the session that asked for it. Code comes before the reason so its
 * visibility never depends on how long that reason is.
 */
export function ToolboxProposalDetail({
  selectedID,
  summary,
  detail,
  loading,
  error,
  errorMessage,
  current,
  headingRef,
  onRefresh,
  onRetry
}: {
  selectedID: string | null
  summary: ToolProposalSummary | null
  detail: ToolProposal | null
  loading: boolean
  error: ProposalDetailError | null
  errorMessage: string | null
  current: ToolDetail | null
  headingRef: React.RefObject<HTMLHeadingElement | null>
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  if (selectedID === null) return <></>
  const kind = detail?.kind ?? summary?.kind ?? 'new'
  return (
    <article className="flex min-w-0 flex-col gap-5">
      <DetailHeading
        proposalID={selectedID}
        name={detail?.name ?? summary?.name ?? selectedID}
        kind={kind}
        toolID={detail?.toolID ?? summary?.toolID ?? ''}
        headingRef={headingRef}
      />
      <ToolboxDetailStates
        loading={loading}
        error={error}
        errorMessage={errorMessage}
        labels={PROPOSAL_DETAIL_STATES}
        onRefresh={onRefresh}
        onRetry={onRetry}
      />
      {detail ? (
        <>
          <Destination detail={detail} current={current} />
          <ProposalCode detail={detail} current={current} />
          <Section title={label('toolbox.proposals.reason')}>
            {detail.reason === null ? (
              <MetaText>{label('toolbox.proposals.notProvided')}</MetaText>
            ) : (
              <p className="text-xs break-words whitespace-pre-wrap">{detail.reason}</p>
            )}
          </Section>
          <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-border/60 pt-4 text-xs">
            <ManifestFacts detail={detail} />
          </dl>
          <Inputs inputs={detail.inputs} />
          <Discovery detail={detail} />
          <Section title={label('toolbox.proposals.session')}>
            {detail.sessionID === null ? (
              <MetaText>{label('toolbox.proposals.notProvided')}</MetaText>
            ) : (
              <p className="font-mono text-xs break-all">{detail.sessionID}</p>
            )}
          </Section>
        </>
      ) : null}
    </article>
  )
}
