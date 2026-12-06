import { MoreHorizontalIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import type { Bot } from '../../../../shared/types'
import { Grow, HintText, MetaText, Row, Title } from '@/components/common'
import { ToggleSwitch } from '@/components/common/toggle-switch'
import { Badge } from '@/components/ui/badge'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { agentIconFor } from '@/lib/agent-icons'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { summarizeCron } from './cron-builder'
import { absoluteTime, relativeTime } from './schedule-time'
import type { ScheduleRowState } from '../../stores/schedule-store'

/**
 * A relative time whose tooltip carries the absolute local time; the trigger
 * is focusable so keyboard users can read the absolute value too.
 */
export function RelativeTime({
  timestamp,
  now,
  children
}: {
  timestamp: number
  now: number
  children: (relative: string) => React.ReactNode
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span tabIndex={0} className="underline-offset-2 outline-none focus-visible:underline" />
        }
      >
        {children(relativeTime(timestamp, now))}
      </TooltipTrigger>
      <TooltipContent>
        {label('schedules.absoluteLocal', { time: absoluteTime(timestamp) })}
      </TooltipContent>
    </Tooltip>
  )
}

/** How the cadence line reads while the schedule is in a special state. */
function nextLine(schedule: Schedule, now: number): React.ReactNode {
  if (schedule.running) return <span>{label('schedules.status.starting')}</span>
  if (!schedule.enabled) return <span>{label('schedules.paused')}</span>
  if (schedule.nextRunAt == null) return <span>{label('schedules.nextUnavailable')}</span>
  return (
    <RelativeTime timestamp={schedule.nextRunAt} now={now}>
      {(relative) => label('schedules.next', { time: relative })}
    </RelativeTime>
  )
}

/** "Last: {status} · {time}", "Last: {status}", or "Never run". */
function lastLine(schedule: Schedule, now: number): React.ReactNode {
  if (!schedule.lastStatus) return <span>{label('schedules.neverRun')}</span>
  const status = label(`schedules.status.${schedule.lastStatus}`)
  if (schedule.lastRunAt == null) {
    return <span>{label('schedules.lastWithoutTime', { status })}</span>
  }
  return (
    <RelativeTime timestamp={schedule.lastRunAt} now={now}>
      {(relative) => label('schedules.last', { status, time: relative })}
    </RelativeTime>
  )
}

/** Cadence, project, run status, and any action feedback under the row head. */
function RowDetails({
  schedule,
  projectName,
  reportTitle,
  unread,
  now,
  state,
  announceError,
  onOpenLog,
  onEdit
}: {
  schedule: Schedule
  projectName: string | null
  reportTitle: string | null
  unread: number
  now: number
  state: ScheduleRowState
  announceError: boolean
  onOpenLog: () => void
  onEdit: () => void
}): React.JSX.Element {
  const summary = summarizeCron(schedule.cron)
  const custom = summary === schedule.cron.trim()
  // A tool run skipped on a stale pin is actionable: reviewing sets a new one.
  const reviewable = schedule.runKind === 'tool' && schedule.lastStatus === 'skipped'
  return (
    <>
      <MetaText as="div" className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="min-w-0 break-words">{projectName ?? label('schedules.standalone')}</span>
        {custom ? (
          <span className="break-all font-mono">{schedule.cron}</span>
        ) : (
          <span>{summary}</span>
        )}
        {nextLine(schedule, now)}
        {lastLine(schedule, now)}
        {reportTitle ? <span>{label('schedules.reportsTo', { name: reportTitle })}</span> : null}
      </MetaText>
      {unread > 0 ? (
        <Button variant="ghost" size="sm" className="mt-1 h-6 px-2" onClick={onOpenLog}>
          {label('schedules.unread', { count: unread })}
        </Button>
      ) : null}

      {schedule.lastError ? (
        <Row className="mt-1" wrap>
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  tabIndex={0}
                  role={announceError ? 'alert' : undefined}
                  className="block min-w-0 max-w-full break-words text-destructive underline-offset-2 outline-none focus-visible:underline"
                />
              }
            >
              {schedule.lastError}
            </TooltipTrigger>
            <TooltipContent>{schedule.lastError}</TooltipContent>
          </Tooltip>
          {reviewable ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 shrink-0 px-2"
              aria-label={`${label('schedules.reviewTool')}: ${schedule.name}`}
              onClick={onEdit}
            >
              {label('schedules.reviewTool')}
            </Button>
          ) : null}
        </Row>
      ) : null}

      {schedule.lastReportStatus === 'failed' ? (
        <div role="alert" className="mt-1">
          <HintText tone="danger" className="p-0">
            {label('schedules.reportFailed')}
            {schedule.lastReportError ? `: ${schedule.lastReportError}` : ''}
          </HintText>
        </div>
      ) : null}
      {state.runRequested ? (
        <MetaText as="div" className="mt-1">
          {label('schedules.runRequested')}
        </MetaText>
      ) : null}
      {state.error ? (
        <p role="alert" className="mt-1 text-xs leading-4 text-destructive">
          {state.error}
        </p>
      ) : null}
    </>
  )
}

/** Who a run drives: the agent with its avatar, or the tool a schedule pins. */
function RunTarget({
  schedule,
  bot,
  stale
}: {
  schedule: Schedule
  bot: Bot | undefined
  /** The last run was skipped because the pinned tool version moved. */
  stale: boolean
}): React.JSX.Element {
  if (schedule.runKind === 'tool') {
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="max-w-40 truncate text-muted-foreground">
          {`${label('schedules.form.runTool')} · ${schedule.toolID ?? ''}`}
        </span>
        {stale ? <Badge variant="destructive">{label('schedules.pinMoved')}</Badge> : null}
      </span>
    )
  }
  if (!bot) {
    return <MetaText className="text-destructive">{label('schedules.agentUnavailable')}</MetaText>
  }
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AgentAvatar
        name={bot.name}
        color={bot.color}
        src={agentIconFor(bot.avatar)}
        background={bot.avatarBackground}
      />
      <span className="max-w-32 truncate text-muted-foreground">{bot.name}</span>
    </span>
  )
}

/** One schedule: name, enable switch, agent, cadence, run status, and actions. */
export function ScheduleRow({
  schedule,
  bot,
  projectName,
  reportTitle,
  unread,
  now,
  state,
  announceError,
  actionRef,
  onToggle,
  onRun,
  onEdit,
  onConvert,
  onOpenLog,
  onDelete
}: {
  schedule: Schedule
  bot: Bot | undefined
  projectName: string | null
  reportTitle: string | null
  unread: number
  now: number
  state: ScheduleRowState
  announceError: boolean
  actionRef: (element: HTMLButtonElement | null) => void
  onToggle: () => void
  onRun: () => void
  onEdit: () => void
  onConvert: () => void
  onOpenLog: () => void
  onDelete: () => void
}): React.JSX.Element {
  const toolRun = schedule.runKind === 'tool'
  const runDisabled = state.runPending || schedule.running || (!toolRun && !bot)
  const stale = toolRun && schedule.lastStatus === 'skipped'

  return (
    <li className="rounded-lg border border-border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Grow as="div" className="min-w-36">
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  tabIndex={0}
                  className="block max-w-full truncate rounded-sm outline-none focus-visible:underline"
                />
              }
            >
              <Title className="block">{schedule.name}</Title>
            </TooltipTrigger>
            <TooltipContent>{schedule.name}</TooltipContent>
          </Tooltip>
        </Grow>
        <ToggleSwitch
          checked={schedule.enabled}
          disabled={state.togglePending}
          labelText={label('schedules.enableFor', { name: schedule.name })}
          onChange={onToggle}
        />
        <RunTarget schedule={schedule} bot={bot} stale={stale} />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label('schedules.actionsFor', { name: schedule.name })}
                ref={actionRef}
              >
                <MoreHorizontalIcon />
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuItem disabled={runDisabled} onClick={onRun}>
              {label('schedules.runNow')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onEdit}>{label('schedules.edit')}</DropdownMenuItem>
            {toolRun ? null : (
              <DropdownMenuItem onClick={onConvert}>{label('schedules.convert')}</DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onOpenLog}>
              {label('schedules.actions.viewLog')}
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              {label('schedules.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <RowDetails
        schedule={schedule}
        projectName={projectName}
        reportTitle={reportTitle}
        unread={unread}
        now={now}
        state={state}
        announceError={announceError}
        onOpenLog={onOpenLog}
        onEdit={onEdit}
      />
    </li>
  )
}
