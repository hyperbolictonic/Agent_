import { useEffect, useState } from 'react'
import type { ToolDetail } from '../../../../shared/tool-types'

/** Why a proposal's tool could not be read: gone, archived, or unreadable. */
export type ProposalToolError = 'missing' | 'unreadable' | null

/** The tool a proposal pins, loaded for its name, current version and inputs. */
export interface ProposalToolState {
  tool: ToolDetail | null
  loading: boolean
  error: ProposalToolError
}

interface Loaded {
  id: string | null
  tool: ToolDetail | null
  loading: boolean
  error: ProposalToolError
}

const EMPTY: Loaded = { id: null, tool: null, loading: false, error: null }

/**
 * When to use: show the tool behind a tool proposal, including its current
 * version, so the reviewer can see a moved pin before approving.
 */
export function useProposalTool(toolID: string | null): ProposalToolState {
  const [loaded, setLoaded] = useState<Loaded>(EMPTY)

  useEffect(() => {
    if (toolID === null) return
    let cancelled = false
    window.api
      .getTool(toolID)
      .then((tool) => {
        if (cancelled) return
        setLoaded({
          id: toolID,
          tool,
          loading: false,
          error: tool === null ? 'missing' : null
        })
      })
      .catch(() => {
        if (cancelled) return
        setLoaded({ id: toolID, tool: null, loading: false, error: 'unreadable' })
      })
    return () => {
      cancelled = true
    }
  }, [toolID])

  // An id with no answer yet is loading; the previous tool is never shown.
  if (toolID === null) return { tool: null, loading: false, error: null }
  if (loaded.id !== toolID) return { tool: null, loading: true, error: null }
  return { tool: loaded.tool, loading: loaded.loading, error: loaded.error }
}
