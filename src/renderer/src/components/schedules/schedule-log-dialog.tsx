import { useEffect } from 'react'
import { label } from '../../../../shared/labels'
import type { Schedule, ScheduleRun } from '../../../../shared/schedule-types'
import { FieldLabel, HintText, MetaText, Row } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { useAppStore } from '@/stores/app-store'
import { useScheduleStore } from '@/stores/schedule-store'
import { formatCost, formatTokens } from './schedule-format'
import { RelativeTime } from './schedule-row'
import { useNow } from './schedule-time'

/** A compact duration for a finished run, rounded to the nearest unit. */
function durationText(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000))
  if (seconds < 60) return label('schedules.log.seconds', { count: seconds })
  const minutes = Math.round(seconds / 60)
  return label('schedules.log.minutes', { count: minutes })
}

/** "1.2k in · 340 out · 48 cached", zero segments dropped. */
function tokenLine(usage: NonNullable<ScheduleRun['usage']>): string {
  const parts: string[] = []
  if (usage.inputTokens > 0)
    parts.push(label('schedules.log.tokensIn', { count: formatTokens(usage.inputTokens) }))
  if (usage.outputTokens > 0)
    parts.push(label('schedules.log.tokensOut', { count: formatTokens(usage.outputTokens) }))
  if (usage.cachedTokens > 0)
    parts.push(label('schedules.log.tokensCached', { count: formatTokens(usage.cachedTokens) }))
  return parts.join(' · ')
}

/** What the report line says for one run. */
function reportText(run: ScheduleRun, targetName: string | null): string {
  if (run.reportMode === 'none' || !run.reportTargetID) return label('schedules.log.reportNone')
  const name = targetName ?? label('schedules.reportUnavailable')
  if (run.reportStatus === 'sent') return label('schedules.log.reportSent', { name })
  if (run.reportStatus === 'failed') return label('schedules.log.reportFailed', { name })
  return label('schedules.log.reportPending', { name })
}

/** "Tool {id} v{version}", or the id alone when the run never pinned one. */
function toolText(run: ScheduleRun): string {
  if (run.toolID === null) return label('schedules.form.runTool')
  if (run.toolVersion == null) return `${label('schedules.form.runTool')} ${run.toolID}`
  return label('schedules.log.tool', { id: run.toolID, version: run.toolVersion })
}

/** A refusal writes its message to both the summary and the error; show it once. */
function repeatsSummary(error: string | null, summary: string): boolean {
  if (error === null) return false
  const squash = (text: string): string => text.replace(/\s+/g, ' ').trim()
  return squash(error) === squash(summary)
}

/** The combined tool output, scrollable and wrapped; absent when none was kept. */
function OutputBlock({
  id,
  output
}: {
  id: string
  output: string | null
}): React.JSX.Element | null {
  if (output === null) return null
  const labelID = `${id}-output`
  return (
    <div className="mt-2 flex flex-col gap-1">
      <FieldLabel id={labelID}>{label('schedules.log.output')}</FieldLabel>
      <pre
        tabIndex={0}
        aria-labelledby={labelID}
        className="max-h-40 overflow-auto rounded-md border border-border/60 bg-muted/30 p-2 font-mono text-xs whitespace-pre-wrap break-words"
      >
        {output}
      </pre>
    </div>
  )
}

/** One recorded run: status, summary, timing, report outcome, and its session. */
function RunEntry({
  run,
  now,
  targetName,
  onOpenSession
}: {
  run: ScheduleRun
  now: number
  targetName: string | null
  onOpenSession: (sessionID: string) => void
}): React.JSX.Element {
  const toolRun = run.kind === 'tool'
  const usage = toolRun ? null : run.usage
  const cost = usage?.cost != null && Number.isFinite(usage.cost) ? formatCost(usage.cost) : null
  const tokens = usage ? tokenLine(usage) : null
  const errorText = repeatsSummary(run.error, run.summary) ? null : run.error
  return (
    <div className="flex flex-col gap-1 border-b border-border/60 py-3 text-sm last:border-b-0">
      <Row className="justify-between">
        <span className="font-medium">{label(`schedules.status.${run.status}`)}</span>
        <RelativeTime timestamp={run.startedAt} now={now}>
          {(relative) => <MetaText>{relative}</MetaText>}
        </RelativeTime>
      </Row>
      <p className="break-words">{run.summary || label('schedules.log.noSummary')}</p>
      <MetaText as="div" className="flex flex-wrap gap-x-3 gap-y-1">
        {run.finishedAt ? (
          <span>
            {label('schedules.log.duration', {
              duration: durationText(run.finishedAt - run.startedAt)
            })}
          </span>
        ) : null}
        {toolRun ? <span>{toolText(run)}</span> : null}
        {toolRun && run.exitCode != null ? (
          <span>{label('schedules.log.exit', { code: run.exitCode })}</span>
        ) : null}
        {toolRun ? <span>{label('schedules.log.noCost')}</span> : null}
        {toolRun ? <span>{label('schedules.log.noSession')}</span> : null}
        {cost ? <span>{`${label('schedules.log.cost')} ${cost}`}</span> : null}
        <span>{reportText(run, targetName)}</span>
      </MetaText>
      {toolRun && run.toolHash ? (
        <MetaText as="div" className="font-mono break-all">
          {label('schedules.log.hash', { hash: run.toolHash })}
        </MetaText>
      ) : null}
      {tokens ? <MetaText as="div">{tokens}</MetaText> : null}
      {toolRun ? <OutputBlock id={run.id} output={run.output} /> : null}
      {errorText ? (
        <HintText tone="danger" className="p-0">
          {errorText}
        </HintText>
      ) : null}
      {run.reportError ? (
        <HintText tone="danger" className="p-0">
          {run.reportError}
        </HintText>
      ) : null}
      {toolRun ? null : (
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={!run.sessionID}
            onClick={() => (run.sessionID ? onOpenSession(run.sessionID) : undefined)}
          >
            {run.sessionID
              ? label('schedules.log.openSession')
              : label('schedules.log.otherSession')}
          </Button>
        </div>
      )}
    </div>
  )
}

/** The loaded runs and their loading/error state for one open schedule. */
function useLogEntries(schedule: Schedule | null): {
  entries: ScheduleRun[]
  loading: boolean
  failed: boolean
} {
  const runsBySchedule = useScheduleStore((state) => state.runs)
  const loadingBySchedule = useScheduleStore((state) => state.runsLoading)
  const errorBySchedule = useScheduleStore((state) => state.runsError)
  const loadRuns = useScheduleStore((state) => state.loadRuns)
  const scheduleID = schedule?.id
  const lastRunAt = schedule?.lastRunAt
  const lastStatus = schedule?.lastStatus
  useEffect(() => {
    if (scheduleID) loadRuns(scheduleID)
  }, [scheduleID, lastRunAt, lastStatus, loadRuns])
  return {
    entries: scheduleID ? (runsBySchedule[scheduleID] ?? []) : [],
    loading: scheduleID ? loadingBySchedule[scheduleID] : false,
    failed: scheduleID ? errorBySchedule[scheduleID] : false
  }
}

/** One total across the loaded runs, shown only when at least one reported a cost. */
function totalCostText(entries: ScheduleRun[]): string | null {
  const costs = entries
    .map((run) => run.usage?.cost)
    .filter((cost): cost is number => cost != null && Number.isFinite(cost))
  if (costs.length === 0) return null
  return label('schedules.log.total', { cost: formatCost(costs.reduce((a, b) => a + b, 0)) })
}

/**
 * The database-backed run log for one schedule: every run, its status,
 * summary, report outcome, and a link to the session.
 * @chrome detail - Read one schedule's run history.
 * @surface schedule.log - Read a schedule's finished-run log and open its session.
 */
export function ScheduleLogDialog({
  schedule,
  onClose
}: {
  schedule: Schedule | null
  onClose: () => void
}): React.JSX.Element {
  const selectSession = useAppStore((state) => state.selectSession)
  const sessions = useAppStore((state) => state.sessions)
  const setSidebarView = useAppStore((state) => state.setSidebarView)
  const now = useNow()
  const { entries, loading, failed } = useLogEntries(schedule)
  const totalCost = totalCostText(entries)

  const openSession = (sessionID: string): void => {
    setSidebarView('sessions')
    void selectSession(sessionID)
    onClose()
  }

  const targetName = schedule?.reportSessionID
    ? (sessions.find((session) => session.id === schedule.reportSessionID)?.title ?? null)
    : null

  return (
    <Dialog open={Boolean(schedule)} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton
        className="flex max-h-[calc(100vh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 px-4 pt-4 pb-2 pe-10">
          <DialogTitle>{label('schedules.log.title')}</DialogTitle>
          <DialogDescription>
            {schedule ? label('schedules.log.description', { name: schedule.name }) : ''}
          </DialogDescription>
          {totalCost ? <MetaText as="div">{totalCost}</MetaText> : null}
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {entries.length === 0 ? (
            <HintText tone={failed ? 'danger' : undefined}>
              {loading
                ? label('schedules.log.loading')
                : failed
                  ? label('schedules.log.loadError')
                  : label('schedules.log.empty')}
            </HintText>
          ) : (
            <div className="flex flex-col">
              {entries.map((run) => (
                <RunEntry
                  key={run.id}
                  run={run}
                  now={now}
                  targetName={targetName}
                  onOpenSession={openSession}
                />
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 shrink-0 flex-col-reverse gap-2 rounded-none border-t bg-muted px-4 py-3 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            {label('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
