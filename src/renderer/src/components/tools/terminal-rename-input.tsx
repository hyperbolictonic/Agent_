import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import { focusRing } from './terminal-focus'
import type { TabRename } from './use-tab-rename'

/** The measured inline editor, rendered beside the tablist, never inside it. */
export function TerminalRenameInput({ rename }: { rename: TabRename }): React.JSX.Element | null {
  const id = rename.editingID
  if (!id || !rename.box) return null

  return (
    <input
      key={id}
      autoFocus
      value={rename.draft}
      maxLength={48}
      aria-label={label('terminal.tabTitle')}
      style={{ left: rename.box.left, top: rename.box.top, width: rename.box.width }}
      className={cn(
        'absolute z-20 h-6 rounded-sm border-0 border-b border-border bg-background px-1 text-[10.5px] leading-[14px] text-foreground outline-none',
        focusRing
      )}
      onChange={(event) => rename.change(event.target.value)}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={() => rename.commit(id, false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          rename.commit(id, true)
        } else if (event.key === 'Escape') {
          event.preventDefault()
          // Unmount first, so the input's blur cannot commit.
          rename.cancel(id)
        }
      }}
    />
  )
}
