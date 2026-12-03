import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'

/**
 * Actions for the selected tab, exposed outside the tablist. They stay out of
 * the tab sequence until focused, then appear as a small popover.
 */
export function TerminalTabRemotes({
  activeTab,
  onRename,
  onClose
}: {
  activeTab: TerminalTabInfo | null
  onRename: (id: string, title: string) => void
  onClose: (id: string) => void
}): React.JSX.Element {
  const labelFor = (key: 'terminal.renameCurrent' | 'terminal.closeCurrent'): string =>
    activeTab ? `${label(key)}: ${activeTab.title}` : label(key)

  return (
    <div className="sr-only focus-within:not-sr-only focus-within:absolute focus-within:top-full focus-within:right-2 focus-within:z-50 focus-within:mt-1 focus-within:flex focus-within:max-w-[calc(100%-1rem)] focus-within:gap-1 focus-within:rounded-md focus-within:border focus-within:border-border focus-within:bg-popover focus-within:p-1 focus-within:shadow-md">
      <button
        type="button"
        disabled={!activeTab}
        title={label('terminal.renameCurrent')}
        aria-label={labelFor('terminal.renameCurrent')}
        onClick={() => activeTab && onRename(activeTab.id, activeTab.title)}
        className="truncate rounded-sm px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
      >
        {label('terminal.renameCurrent')}
      </button>
      <button
        type="button"
        disabled={!activeTab}
        title={label('terminal.closeCurrent')}
        aria-label={labelFor('terminal.closeCurrent')}
        onClick={() => activeTab && onClose(activeTab.id)}
        className="truncate rounded-sm px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
      >
        {label('terminal.closeCurrent')}
      </button>
    </div>
  )
}
