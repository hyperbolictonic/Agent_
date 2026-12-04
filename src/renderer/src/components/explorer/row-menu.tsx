import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { label } from '../../../../shared/labels'
import type { OsPending } from './use-file-open'

/**
 * When to use: give one tree row a context menu with only Open (files) and
 * Open file location, without touching the row's own click behavior. The
 * trigger composes around the existing row button; nothing is nested.
 */
export function RowMenu({
  name,
  kind,
  pending,
  restoreRef,
  onOpen,
  onReveal,
  children
}: {
  name: string
  kind: 'file' | 'directory'
  pending: OsPending | null
  /** The row button, focused again when the menu closes. */
  restoreRef: React.RefObject<HTMLButtonElement | null>
  onOpen: () => void
  onReveal: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <ContextMenu
      onOpenChange={(open) => {
        if (!open) requestAnimationFrame(() => restoreRef.current?.focus())
      }}
    >
      <ContextMenuTrigger className="block" onKeyDown={openWithKeyboard}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuGroup>
          <ContextMenuLabel className="max-w-48 truncate">{name}</ContextMenuLabel>
          {kind === 'file' ? (
            <ContextMenuItem disabled={pending !== null} onClick={onOpen}>
              {label('explorer.open')}
            </ContextMenuItem>
          ) : null}
          <ContextMenuItem disabled={pending !== null} onClick={onReveal}>
            {label('explorer.openLocation')}
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  )
}

/**
 * Shift+F10 and the menu key open the menu through the same flow a right
 * click uses, positioned at the row instead of the cursor.
 */
function openWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>): void {
  if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
  event.preventDefault()
  const element = event.currentTarget
  const rect = element.getBoundingClientRect()
  element.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    })
  )
}
