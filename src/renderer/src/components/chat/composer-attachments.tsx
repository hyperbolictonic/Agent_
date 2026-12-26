import { PaperclipIcon, XIcon } from 'lucide-react'
import { useRef, type RefObject } from 'react'
import { label } from '../../../../shared/labels'
import { MetaText } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import type { DraftAttachment } from '@/stores/draft-store'

/**
 * The composer's attachment chips and reading status. Removing a chip moves
 * focus to the next chip's Remove control, or back to Add files when none is
 * left; full names stay available through each chip's title.
 */
export function ComposerAttachments({
  attachments,
  reading,
  onRemove,
  addButtonRef
}: {
  attachments: DraftAttachment[]
  reading: number
  onRemove: (id: string) => void
  addButtonRef: RefObject<HTMLButtonElement | null>
}): React.JSX.Element | null {
  const removeRefs = useRef(new Map<string, HTMLButtonElement>())

  const remove = (id: string): void => {
    const index = attachments.findIndex((file) => file.id === id)
    const next = index >= 0 ? attachments[index + 1] : undefined
    onRemove(id)
    requestAnimationFrame(() => {
      const control = next ? removeRefs.current.get(next.id) : undefined
      if (control) control.focus()
      else addButtonRef.current?.focus()
    })
  }

  if (attachments.length === 0 && reading === 0) return null

  return (
    <div className="flex max-h-24 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 overflow-x-hidden overflow-y-auto">
      {attachments.length > 0 ? (
        <ul
          aria-label={label('chat.attach.list')}
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          {attachments.map((file) => (
            <li key={file.id} className="min-w-0 max-w-full">
              <Badge
                variant="secondary"
                className="max-w-full min-w-0 gap-1 overflow-visible pe-0.5"
              >
                <span aria-hidden className="inline-flex shrink-0">
                  <PaperclipIcon className="size-3" />
                </span>
                <span
                  className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap"
                  title={file.name}
                >
                  {file.name}
                </span>
                <button
                  type="button"
                  ref={(node) => {
                    if (node) removeRefs.current.set(file.id, node)
                    else removeRefs.current.delete(file.id)
                  }}
                  aria-label={label('chat.attach.remove', { name: file.name })}
                  title={label('chat.attach.remove', { name: file.name })}
                  onClick={() => remove(file.id)}
                  className="rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <XIcon aria-hidden className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
      {reading > 0 ? (
        <span role="status">
          <MetaText>{label('chat.attach.reading')}</MetaText>
        </span>
      ) : null}
    </div>
  )
}
