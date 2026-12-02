import type { ReactNode } from 'react'

/** The changes split: list and body side by side, or stacked when narrow. */
export function ChangesLayout({
  list,
  body,
  wide,
  showBody
}: {
  list: ReactNode
  body: ReactNode
  wide: boolean
  showBody: boolean
}): React.JSX.Element {
  if (!wide) {
    return (
      <div className="panel-column">
        <div className="flex min-h-0 flex-1 flex-col">{list}</div>
        {showBody ? (
          <div className="h-2/5 min-h-0 shrink-0 border-t border-border/60">{body}</div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="w-60 shrink-0 border-e border-border/60">{list}</div>
      <div className="pane-fill min-w-0 overflow-auto">{body}</div>
    </div>
  )
}
