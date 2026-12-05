import { useEffect, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { CheckToolInput, ToolCheck, ToolReuseOverride } from '../../../../shared/tool-types'

/** How long the name has to settle before the check asks the service. */
const CHECK_DEBOUNCE_MS = 400

/** The states the similar-tools panel renders, one at a time. */
export type ToolCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ready'; check: ToolCheck }
  | { status: 'error' }

/** The proposed tool's fields; only a non-empty name triggers a request. */
export interface ToolCheckRequest {
  name: string
  description: string
  category: string
}

/** The check and its retry action. */
export interface ToolCheckControls {
  state: ToolCheckState
  /** Ask again after a failed check. */
  retry(): void
}

/** One answer, tagged with the request that produced it. */
interface CheckAnswer {
  key: string
  /** The verdict, or null when the request failed. */
  check: ToolCheck | null
}

/** The panel's state, derived from the request and its answer rather than stored. */
function checkStateOf(key: string, answer: CheckAnswer | null): ToolCheckState {
  if (key === '') return { status: 'idle' }
  if (answer === null || answer.key !== key) return { status: 'checking' }
  if (answer.check === null) return { status: 'error' }
  return { status: 'ready', check: answer.check }
}

/**
 * Debounced reuse check for the tool being created. The answer is tagged with
 * the request it belongs to, so a slow answer for an earlier name can never
 * replace a newer one, and a blank name never reaches the service.
 */
export function useToolCheck(request: ToolCheckRequest, enabled: boolean): ToolCheckControls {
  const name = request.name.trim()
  const description = request.description.trim()
  const category = request.category
  const [answer, setAnswer] = useState<CheckAnswer | null>(null)
  const [attempt, setAttempt] = useState(0)
  // Closing the dialog or clearing the name drops the panel back to idle, and
  // reopening for another create starts from nothing.
  const base = enabled && name !== '' ? [name, description, category].join('\u0000') : ''
  const key = base === '' ? '' : `${base}\u0000${attempt}`

  useEffect(() => {
    if (key === '') return
    let cancelled = false
    const timer = setTimeout(() => {
      const input: CheckToolInput = {
        name,
        ...(description === '' ? {} : { description }),
        ...(category === '' ? {} : { category })
      }
      window.api
        .checkTool(input)
        .then((check) => {
          if (!cancelled) setAnswer({ key, check })
        })
        .catch(() => {
          if (!cancelled) setAnswer({ key, check: null })
        })
    }, CHECK_DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key, name, description, category])

  return { state: checkStateOf(key, answer), retry: () => setAttempt((count) => count + 1) }
}

/** The deliberate-override block's state, derived from the current check. */
export interface ToolOverrideState {
  /** True when the verdict needs an override before submit is allowed. */
  required: boolean
  /** The checkbox, which only counts while it matches the current verdict. */
  enabled: boolean
  /** True once the override is complete. */
  ready: boolean
  reason: string
  setEnabled(enabled: boolean): void
  setReason(reason: string): void
  /** The override to send with the create request, when one is needed. */
  result: ToolReuseOverride | undefined
}

/**
 * The identity of the decision the checkbox was ticked for. A different top
 * match or verdict is a different decision, so the box resets by itself
 * without an effect that writes state back.
 */
function decisionKey(state: ToolCheckState): string {
  if (state.status !== 'ready' || state.check.verdict === 'new') return ''
  return `${state.check.verdict}:${state.check.matches[0]?.summary.id ?? ''}`
}

/**
 * The override checkbox and its reason. The box only unlocks submit for the
 * decision it was ticked for; any new verdict has to be confirmed again.
 */
export function useToolOverride(state: ToolCheckState): ToolOverrideState {
  const [choice, setChoice] = useState<{ key: string; enabled: boolean } | null>(null)
  const [reason, setReason] = useState(() => label('toolbox.similar.defaultReason'))
  const key = decisionKey(state)
  const required = key !== ''
  const enabled = required && choice !== null && choice.key === key && choice.enabled
  const trimmed = reason.trim()
  const ready = !required || (enabled && trimmed !== '')
  const candidate = state.status === 'ready' ? state.check.matches[0]?.summary.id : undefined

  return {
    required,
    enabled,
    ready,
    reason,
    setEnabled: (next) => setChoice(next ? { key, enabled: true } : null),
    setReason,
    result:
      required && enabled && trimmed !== ''
        ? { reason: trimmed, ...(candidate === undefined ? {} : { candidateID: candidate }) }
        : undefined
  }
}
