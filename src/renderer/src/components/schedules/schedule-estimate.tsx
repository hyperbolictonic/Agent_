import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type {
  ReportMode,
  ScheduleEstimate,
  ScheduleRunKind
} from '../../../../shared/schedule-types'
import { HintText, MetaText } from '@/components/common'
import { formatCost } from './schedule-format'

/** How long typing keeps the estimate from firing. */
const ESTIMATE_DEBOUNCE_MS = 400

/** The last settled answer, tagged with the request it belongs to. */
interface EstimateResult {
  key: string
  /** The projection, or null when the request failed and the line stays silent. */
  estimate: ScheduleEstimate | null
}

/** The line a history-based estimate explains itself with. */
function sourceHint(estimate: ScheduleEstimate): string | null {
  if (estimate.source === 'history') return label('schedules.estimate.history')
  if (estimate.source === 'model')
    return label('schedules.estimate.assumed', {
      output: estimate.assumptions.outputTokens,
      input: estimate.assumptions.baseInputTokens
    })
  return null
}

/** The cost-and-frequency line, or the runs line when the model cannot be priced. */
function estimateText(estimate: ScheduleEstimate): string {
  const runs = label('schedules.estimate.runs', { count: estimate.runsPerMonth })
  if (estimate.costPerRun == null || estimate.monthlyCost == null) return runs
  return [
    label('schedules.estimate.perRun', { cost: `~${formatCost(estimate.costPerRun)}` }),
    label('schedules.estimate.perMonth', { cost: formatCost(estimate.monthlyCost) }),
    runs
  ].join(' · ')
}

/** A tool run spends no model tokens, so only its cadence is worth stating. */
function toolText(estimate: ScheduleEstimate): string {
  return label('schedules.estimate.tool', { count: estimate.runsPerMonth })
}

/**
 * A pre-save projection of one schedule's cost, shown as muted meta text.
 * Debounced and self-fetching; renders nothing until the run and cron are usable.
 * A tool run prices at zero and needs neither an agent nor a prompt.
 */
export function ScheduleEstimate({
  botID,
  prompt,
  cron,
  reportMode,
  runKind,
  enabled
}: {
  botID: string
  prompt: string
  cron: string
  reportMode: ReportMode
  runKind: ScheduleRunKind
  enabled: boolean
}): React.JSX.Element | null {
  const [result, setResult] = useState<EstimateResult | null>(null)
  const toolRun = runKind === 'tool'
  const valid = enabled && cron !== '' && (toolRun || (botID !== '' && prompt.trim() !== ''))
  // One identity for "these inputs"; a settled answer only shows under its own key.
  const key = valid
    ? `${runKind}\u0000${botID}\u0000${prompt}\u0000${cron}\u0000${reportMode}`
    : null

  useEffect(() => {
    if (key === null) return
    let cancelled = false
    const timer = setTimeout(() => {
      window.api
        .estimateSchedule({
          // The schema rejects a present-but-empty id; tool runs have no agent.
          botID: botID === '' ? undefined : botID,
          prompt,
          cron,
          reportMode,
          runKind
        })
        .then((estimate) => {
          if (!cancelled) setResult({ key, estimate })
        })
        .catch(() => {
          // The form already surfaces cron and validation errors; stay silent.
          if (!cancelled) setResult({ key, estimate: null })
        })
    }, ESTIMATE_DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key, botID, prompt, cron, reportMode, runKind])

  if (key === null) return null
  const estimate = result !== null && result.key === key ? result.estimate : null
  // A failed request keeps the line silent instead of claiming a projection.
  if (estimate === null && result !== null && result.key === key) return null

  return (
    <div aria-live="polite">
      <MetaText as="div">
        {estimate === null
          ? label('schedules.estimate.pending')
          : toolRun
            ? toolText(estimate)
            : estimateText(estimate)}
      </MetaText>
      {estimate !== null && !toolRun ? (
        <>
          {sourceHint(estimate) ? (
            <HintText className="p-0">{sourceHint(estimate)}</HintText>
          ) : null}
          {estimate.costPerRun == null ? (
            <HintText className="p-0">{label('schedules.estimate.noPricing')}</HintText>
          ) : null}
        </>
      ) : null}
      {estimate !== null && reportMode === 'message' ? (
        <HintText className="p-0">{label('schedules.estimate.message')}</HintText>
      ) : null}
    </div>
  )
}
