import { ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { label } from '../../../../shared/labels'
import type { TerminalFindResult } from './terminal-screen-find'
import type { TerminalFind } from './use-terminal-find'

/** The count line: blank before a search, then the addon's numbers. */
function countText(query: string, searchedFor: string | null, result: TerminalFindResult): string {
  if (!query || searchedFor !== query) return ''
  if (result.count === 0) return label('terminal.findNone')
  if (result.index < 0) return label('terminal.findCount', { current: '?', total: result.count })
  return label('terminal.findCount', { current: result.index + 1, total: result.count })
}

/**
 * The find row inside a terminal's toolbar: query, count, navigation.
 * @primitive One terminal's find bar; the terminal view owns the surface.
 */
export function TerminalFindBar({ find }: { find: TerminalFind }): React.JSX.Element {
  const query = useRef<HTMLInputElement>(null)

  // Opening, and every Ctrl/Cmd+F while open, put the caret back and select it.
  useEffect(() => {
    query.current?.focus()
    query.current?.select()
  }, [find.request])

  // A query can be searched even when the previous one found nothing, so mouse
  // users can press next after changing it instead of being stuck disabled.
  const navigate = !find.query

  return (
    <div className="flex h-7 min-w-0 items-center gap-1 border-t border-border/60 px-2">
      <input
        ref={query}
        data-terminal-find
        value={find.query}
        aria-label={label('terminal.findInput')}
        aria-invalid={(find.searchedFor === find.query && find.result.count === 0) || undefined}
        onChange={(event) => find.setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            find.close()
            return
          }
          if (event.key !== 'Enter') return
          event.preventDefault()
          if (event.shiftKey) find.previous()
          else find.next()
        }}
        className="h-6 min-w-0 flex-1 rounded-sm border border-input bg-background px-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
      />
      <span aria-live="polite" className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
        {countText(find.query, find.searchedFor, find.result)}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={label('terminal.findPrevious')}
        title={label('terminal.findPrevious')}
        disabled={navigate}
        onClick={find.previous}
      >
        <ChevronUpIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={label('terminal.findNext')}
        title={label('terminal.findNext')}
        disabled={navigate}
        onClick={find.next}
      >
        <ChevronDownIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={label('terminal.findClose')}
        title={label('terminal.findClose')}
        onClick={find.close}
      >
        <XIcon />
      </Button>
    </div>
  )
}
