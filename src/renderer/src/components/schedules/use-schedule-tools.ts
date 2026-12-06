import { useCallback, useEffect, useState } from 'react'
import type { ToolDetail, ToolSummary } from '../../../../shared/tool-types'

/** The toolbox as the schedule dialog reads it: the list plus the chosen tool. */
export interface ScheduleToolsState {
  /** Non-archived tools, as the picker offers them. */
  tools: ToolSummary[]
  loading: boolean
  /** The list could not be read; the picker says so instead of offering nothing. */
  failed: boolean
  /** The chosen tool's manifest, for its declared inputs; null while loading. */
  detail: ToolDetail | null
  /** Whether the chosen tool is still listed, so a run would find it. */
  available: boolean
  /** The chosen tool's current version, or null when it is unknown. */
  currentVersion: number | null
  /** Re-read the list after a nested create, so the new tool is offered. */
  refresh(): void
}

/** A detail response tagged with the id it belongs to, so a stale one is ignored. */
interface DetailState {
  id: string
  tool: ToolDetail | null
}

/**
 * When to use: load the toolbox and the selected tool for the schedule dialog,
 * so the form can validate a tool pin before it saves.
 */
export function useScheduleTools(toolID: string): ScheduleToolsState {
  const [tools, setTools] = useState<ToolSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [detail, setDetail] = useState<DetailState | null>(null)
  const [version, setVersion] = useState(0)

  const refresh = useCallback((): void => setVersion((current) => current + 1), [])

  useEffect(() => {
    let cancelled = false
    window.api
      .listTools()
      .then((list) => {
        if (cancelled) return
        setTools(list)
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setFailed(true)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [version])

  useEffect(() => {
    if (toolID === '') return
    let cancelled = false
    window.api
      .getTool(toolID)
      .then((tool) => {
        if (!cancelled) setDetail({ id: toolID, tool })
      })
      .catch(() => {
        if (!cancelled) setDetail({ id: toolID, tool: null })
      })
    return () => {
      cancelled = true
    }
  }, [toolID])

  const summary = tools.find((tool) => tool.id === toolID)
  return {
    tools,
    loading,
    failed,
    detail: detail !== null && detail.id === toolID ? detail.tool : null,
    // A list that could not be read must not invalidate a saved pin, so only a
    // successful list can prove a tool is gone.
    available: failed ? toolID !== '' : summary !== undefined,
    currentVersion: summary?.version ?? null,
    refresh
  }
}
