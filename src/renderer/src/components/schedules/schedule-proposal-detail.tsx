import { label } from '../../../../shared/labels'
import type { ScheduleProposal } from '../../../../shared/schedule-proposal-types'
import { FieldLabel, MetaText, Stack, Title } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import { useProjectStore } from '@/stores/project-store'
import { summarizeCron } from './cron-builder'
import { ScheduleEstimate } from './schedule-estimate'
import { relativeTime, useNow } from './schedule-time'
import { useCronPreview, type CronPreview } from './use-schedules'
import type { ProposalDetailError } from './use-schedule-proposals'

/** One titled block of the proposal, ruled off from the section above it. */
function Section(props: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="border-t border-border/60 pt-4" aria-label={props.title}>
      <FieldLabel as="h3">{props.title}</FieldLabel>
      <div className="mt-2 flex flex-col gap-2">{props.children}</div>
    </section>
  )
}

/** One term and its value on a single facts row. */
function FactRow({
  term,
  mono = false,
  children
}: {
  term: string
  mono?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  const value = mono ? 'min-w-0 flex-1 break-all font-mono' : 'min-w-0 flex-1 break-words'
  return (
    <div className="flex min-w-0 items-baseline gap-3">
      <span className="w-28 shrink-0 text-muted-foreground">{term}</span>
      <span className={value}>{children}</span>
    </div>
  )
}

/** A failure line that wraps instead of widening the pane. */
function Problem({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="text-xs break-words text-destructive">{children}</p>
}

/** The next-run line for a cron the scheduler has already answered for. */
function nextRunText(preview: CronPreview, now: number): string {
  if (preview.state.kind === 'valid') return relativeTime(preview.state.nextAt, now)
  if (preview.state.kind === 'error') return label('schedules.preview.error')
  if (preview.state.kind === 'idle' || preview.state.kind === 'pending') {
    return label('schedules.preview.checking')
  }
  return label('schedules.nextUnavailable')
}

/** Name and id, above every state so focus has a stable heading. */
function DetailHeading({
  proposalID,
  name,
  headingRef
}: {
  proposalID: string
  name: string
  headingRef: React.RefObject<HTMLHeadingElement | null>
}): React.JSX.Element {
  return (
    <header className="flex min-w-0 flex-col gap-1">
      <h2
        ref={headingRef}
        data-proposal-id={proposalID}
        tabIndex={-1}
        className="min-w-0 text-sm font-medium break-words outline-none"
      >
        {name}
      </h2>
    </header>
  )
}

/** Loading, gone, and unreadable, with the action each state offers. */
function DetailStates({
  loading,
  error,
  errorMessage,
  onRefresh,
  onRetry
}: {
  loading: boolean
  error: ProposalDetailError | null
  errorMessage: string | null
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  if (loading) {
    return (
      <div role="status">
        <MetaText>{label('schedules.proposals.detailLoading')}</MetaText>
      </div>
    )
  }
  if (error === 'missing') {
    return (
      <Stack gap={2}>
        <Problem>{label('schedules.proposals.missing')}</Problem>
        <Button variant="outline" size="sm" className="w-fit" onClick={onRefresh}>
          {label('schedules.proposals.refresh')}
        </Button>
      </Stack>
    )
  }
  if (error !== 'unreadable') return <></>
  return (
    <div role="alert">
      <Stack gap={2}>
        <Problem>{label('schedules.proposals.detailError')}</Problem>
        {errorMessage ? <Problem>{errorMessage}</Problem> : null}
        <Button variant="outline" size="sm" className="w-fit" onClick={onRetry}>
          {label('schedules.retry')}
        </Button>
      </Stack>
    </div>
  )
}

/** Who runs it, which project it joins, and where its runs are reported. */
function ProposalFacts({
  detail,
  preview
}: {
  detail: ScheduleProposal
  preview: CronPreview
}): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const sessions = useAppStore((state) => state.sessions)
  const projects = useProjectStore((state) => state.projects)
  const now = useNow()
  const bot = bots.find((candidate) => candidate.id === detail.botID)
  const project = projects.find((candidate) => candidate.id === detail.projectID)
  const reportTitle = detail.reportSessionID
    ? sessions.find((session) => session.id === detail.reportSessionID)?.title
    : null
  return (
    <div className="flex flex-col gap-1 text-xs">
      <FactRow term={label('schedules.proposals.agent')}>
        {bot ? (
          bot.name
        ) : (
          <span className="flex min-w-0 flex-wrap items-baseline gap-2">
            <span className="min-w-0 break-all font-mono">{detail.botID}</span>
            <span className="text-destructive">{label('schedules.agentUnavailable')}</span>
          </span>
        )}
      </FactRow>
      <FactRow term={label('schedules.proposals.project')}>
        {project?.name ?? label('schedules.standalone')}
      </FactRow>
      <FactRow term={label('schedules.form.reportMode')}>
        {label(`schedules.reportMode.${detail.reportMode}`)}
      </FactRow>
      <FactRow term={label('schedules.proposals.report')}>
        {detail.reportSessionID === null
          ? label('schedules.proposals.notProvided')
          : (reportTitle ?? label('schedules.reportUnavailable'))}
      </FactRow>
      <FactRow term={label('schedules.proposals.cadence')}>
        <span className="flex flex-col gap-0.5">
          <span>{summarizeCron(detail.cron)}</span>
          <span className="font-mono break-all text-muted-foreground">{detail.cron}</span>
        </span>
      </FactRow>
      <FactRow term={label('schedules.proposals.nextRun')}>{nextRunText(preview, now)}</FactRow>
      <FactRow term={label('schedules.proposals.session')} mono>
        {detail.sessionID ?? label('schedules.proposals.notProvided')}
      </FactRow>
    </div>
  )
}

/** The prompt exactly as the agent wrote it, scrolled inside its own box. */
function PromptBlock({ prompt }: { prompt: string }): React.JSX.Element {
  return (
    <div
      tabIndex={0}
      className="max-h-64 overflow-y-auto rounded-lg border border-border/60 bg-muted/40 p-3 text-xs whitespace-pre-wrap break-words outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {prompt}
    </div>
  )
}

/** Everything a reviewer needs before deciding one pending schedule proposal. */
function ProposalDetailBody({ detail }: { detail: ScheduleProposal }): React.JSX.Element {
  const preview = useCronPreview(detail.cron)
  return (
    <Stack gap={5} className="min-w-0">
      <ProposalFacts detail={detail} preview={preview} />
      <Section title={label('schedules.proposals.prompt')}>
        <PromptBlock prompt={detail.prompt} />
      </Section>
      <Section title={label('schedules.proposals.reason')}>
        {detail.reason.trim() === '' ? (
          <MetaText>{label('schedules.proposals.notProvided')}</MetaText>
        ) : (
          <p className="text-xs break-words whitespace-pre-wrap">{detail.reason}</p>
        )}
      </Section>
      <Section title={label('schedules.proposals.estimate')}>
        <ScheduleEstimate
          botID={detail.botID}
          prompt={detail.prompt}
          cron={detail.cron}
          reportMode={detail.reportMode}
          runKind="agent"
          enabled
        />
      </Section>
      <aside className="rounded-lg border border-border/60 bg-muted p-3">
        <Title as="p">{label('schedules.proposals.unattended')}</Title>
      </aside>
    </Stack>
  )
}

/**
 * The selected proposal: name above every state, then who runs it, its cadence
 * and next run, the full prompt, the agent's reason, and the projection.
 */
export function ScheduleProposalDetail({
  selectedID,
  summary,
  detail,
  loading,
  error,
  errorMessage,
  headingRef,
  onRefresh,
  onRetry
}: {
  selectedID: string | null
  summary: ScheduleProposal | null
  detail: ScheduleProposal | null
  loading: boolean
  error: ProposalDetailError | null
  errorMessage: string | null
  headingRef: React.RefObject<HTMLHeadingElement | null>
  onRefresh: () => void
  onRetry: () => void
}): React.JSX.Element {
  if (selectedID === null) return <></>
  return (
    <Stack gap={5} className="min-w-0">
      <DetailHeading
        proposalID={selectedID}
        name={detail?.name ?? summary?.name ?? selectedID}
        headingRef={headingRef}
      />
      <DetailStates
        loading={loading}
        error={error}
        errorMessage={errorMessage}
        onRefresh={onRefresh}
        onRetry={onRetry}
      />
      {detail ? <ProposalDetailBody detail={detail} /> : null}
    </Stack>
  )
}
