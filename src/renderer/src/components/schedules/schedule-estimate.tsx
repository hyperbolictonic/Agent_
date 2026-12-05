import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { EstimateScheduleInput, ScheduleEstimate } from '../../../../shared/schedule-types'
import { HintText, MetaText } from '@/components/common'
import { formatCost } from './schedule-format'

/** How long typing keeps the estimate from firing. */
const ESTIMATE_DEBOUNCE_MS = 400

type EstimateState =
  { kind: 'idle' } | { kind: 'pending' } | { kind: 'ready'; estimate: ScheduleEstimate }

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

/**
 * A pre-save projection of one schedule's cost, shown as muted meta text.
 * Debounced and self-fetching; renders nothing until bot, prompt and cron are usable.
 */
export function ScheduleEstimate({
  botID,
  prompt,
  cron,
  reportMode,
  enabled
}: EstimateScheduleInput & { enabled: boolean }): React.JSX.Element | null {
  const [state, setState] = useState<EstimateState>({ kind: 'idle' })

  const valid = enabled && botID !== '' && prompt.trim() !== '' && cron !== ''
  useEffect(() => {
    if (!valid) {
      setState({ kind: 'idle' })
      return
    }
    setState({ kind: 'pending' })
    let cancelled = false
    const timer = setTimeout(() => {
      window.api
        .estimateSchedule({ botID, prompt, cron, reportMode })
        .then((estimate) => {
          if (!cancelled) setState({ kind: 'ready', estimate })
        })
        .catch(() => {
          // The form already surfaces cron and validation errors; stay silent.
          if (!cancelled) setState({ kind: 'idle' })
        })
    }, ESTIMATE_DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [valid, botID, prompt, cron, reportMode])

  if (state.kind === 'idle') return null

  return (
    <div aria-live="polite">
      <MetaText as="div">
        {state.kind === 'pending'
          ? label('schedules.estimate.pending')
          : estimateText(state.estimate)}
      </MetaText>
      {state.kind === 'ready' ? (
        <>
          {sourceHint(state.estimate) ? (
            <HintText className="p-0">{sourceHint(state.estimate)}</HintText>
          ) : null}
          {state.estimate.costPerRun == null ? (
            <HintText className="p-0">{label('schedules.estimate.noPricing')}</HintText>
          ) : null}
          {reportMode === 'message' ? (
            <HintText className="p-0">{label('schedules.estimate.message')}</HintText>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
