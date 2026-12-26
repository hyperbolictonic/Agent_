import { PaperclipIcon, UserRoundIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Message, MessageAvatar, MessageContent } from '@/components/ui/message'

/** File names as the reader sees them: blank or raw data URIs fall back to the shared name. */
function displayNames(files?: string[]): string[] {
  return (files ?? []).map((name) => {
    const trimmed = name.trim()
    return trimmed && !/^data:/i.test(trimmed) ? trimmed : label('chat.attach.unnamed')
  })
}

/** Read-only attachment names inside a sent or pending message. */
function MessageFiles({ names }: { names: string[] }): React.JSX.Element {
  return (
    <ul
      aria-label={label('chat.attach.list')}
      className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs"
    >
      {names.map((name, index) => (
        <li key={`${index}:${name}`} className="flex min-w-0 max-w-full items-center gap-1">
          <span aria-hidden className="inline-flex shrink-0">
            <PaperclipIcon className="size-3" />
          </span>
          <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap" title={name}>
            {name}
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * When to use: show a person's message, right-aligned with the words, any file
 * names, and an optional footer slot for sent and pending turns alike.
 *
 * @primitive The human message presentation shared by delivered and pending turns.
 */
export function UserMessage({
  text,
  files,
  children
}: {
  text: string
  /** File names carried by the message; rendered read-only after the words. */
  files?: string[]
  /** Footer content below the bubble, such as a pending follow-up's delivery row. */
  children?: React.ReactNode
}): React.JSX.Element {
  const names = displayNames(files)
  return (
    <Message align="end">
      <MessageAvatar aria-hidden>
        <Avatar>
          <AvatarFallback>
            <UserRoundIcon className="size-4" />
          </AvatarFallback>
        </Avatar>
      </MessageAvatar>
      <MessageContent>
        <Bubble align="end" variant="muted">
          <BubbleContent className="flex min-w-0 flex-col gap-1.5 whitespace-pre-wrap">
            {text ? <span className="min-w-0 wrap-break-word">{text}</span> : null}
            {names.length > 0 ? <MessageFiles names={names} /> : null}
          </BubbleContent>
        </Bubble>
        {children}
      </MessageContent>
    </Message>
  )
}
