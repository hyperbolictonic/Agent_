import { useCallback, useEffect, useState } from 'react'
import type { TreeTarget } from './target'
import type { TreeDirs } from './tree-rows'

/** The loaded part of a workspace tree, and the controls that grow it. */
export interface TreeState {
  dirs: TreeDirs
  expanded: Set<string>
  toggle: (path: string) => void
  refresh: () => void
}

/**
 * Lazy tree state: a folder asks for its children the first time it opens, so a
 * big workspace costs only what has been looked at.
 */
export function useTreeDirs(target: TreeTarget): TreeState {
  const [dirs, setDirs] = useState<TreeDirs>({})
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  // A folder with no entry yet is the one being fetched.
  const load = useCallback(
    (path: string) => {
      void window.api
        .listFiles({ ...target, path })
        .then((entries) => setDirs((current) => ({ ...current, [path]: { entries, error: null } })))
        .catch((cause: unknown) =>
          setDirs((current) => ({
            ...current,
            [path]: {
              entries: [],
              error: cause instanceof Error ? cause.message : String(cause)
            }
          }))
        )
    },
    [target]
  )

  useEffect(() => {
    load('')
  }, [load])

  const toggle = (path: string): void => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
        if (!dirs[path] || dirs[path].error) load(path)
      }
      return next
    })
  }

  const refresh = (): void => {
    setDirs({})
    setExpanded(new Set())
    load('')
  }

  return { dirs, expanded, toggle, refresh }
}
