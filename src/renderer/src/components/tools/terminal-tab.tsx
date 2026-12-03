import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { insetRing } from './terminal-focus'

/** The pointer-only close target; the accessible close lives in the strip remotes. */
function TabClose({
  tab,
  active,
  onClose
}: {
  tab: TerminalTabInfo
  active: boolean
  onClose: (id: string) => void
}): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      title={label('terminal.closeTab', { title: tab.title })}
      onClick={() => onClose(tab.id)}
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        'relative z-10 mr-1 grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-background/60 hover:text-foreground',
        active
          ? ''
          : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
      )}
    >
      <XIcon className="size-3" />
    </span>
  )
}

/** One closed or open terminal tab; the editor is a sibling of the tablist. */
export function TerminalTab({
  tab,
  active,
  editing,
  merged,
  tabRef,
  onSelect,
  onClose,
  onStartRename
}: {
  tab: TerminalTabInfo
  active: boolean
  editing: boolean
  merged: boolean
  tabRef: (element: HTMLDivElement | null) => void
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onStartRename: (id: string, title: string) => void
}): React.JSX.Element {
  return (
    <div
      role="presentation"
      className={cn(
        'group relative flex h-6 min-w-20 max-w-40 shrink-0 items-center',
        active ? 'text-foreground' : 'text-muted-foreground'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 -skew-x-[9deg] rounded-t-[4px] border transition-colors duration-150 motion-reduce:transition-none',
          active
            ? cn('border-border/70 bg-background', merged && 'border-b-0')
            : 'border-border/40 bg-muted/70 group-hover:bg-muted'
        )}
      />
      <div
        ref={tabRef}
        role="tab"
        id={`terminal-tab-${tab.id}`}
        aria-selected={active}
        aria-controls={active ? `terminal-panel-${tab.id}` : undefined}
        aria-label={tab.exited ? label('terminal.tabExited', { title: tab.title }) : tab.title}
        aria-keyshortcuts="F2 Delete"
        title={tab.exited ? label('terminal.tabExited', { title: tab.title }) : tab.title}
        tabIndex={active ? 0 : -1}
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData('text/plain', tab.id)
          event.dataTransfer.effectAllowed = 'move'
        }}
        className={cn(
          'relative z-10 flex h-full min-w-0 flex-1 cursor-default items-center gap-1 rounded-sm pr-1 pl-2 text-[10.5px] leading-[14px] outline-none',
          active ? 'font-medium' : 'group-hover:text-foreground',
          insetRing
        )}
        onClick={() => onSelect(tab.id)}
        onKeyDown={(event) => {
          if (event.key === 'F2') {
            event.preventDefault()
            onStartRename(tab.id, tab.title)
          } else if (event.key === 'Delete') {
            event.preventDefault()
            onClose(tab.id)
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onSelect(tab.id)
          }
        }}
      >
        <span
          className={cn('min-w-0 flex-1 truncate', editing && 'invisible')}
          onDoubleClick={() => onStartRename(tab.id, tab.title)}
        >
          {tab.title}
        </span>
        {tab.exited && !editing ? (
          <span
            aria-hidden="true"
            className="size-[5px] shrink-0 rounded-full bg-muted-foreground"
          />
        ) : null}
      </div>
      <TabClose tab={tab} active={active} onClose={onClose} />
    </div>
  )
}
