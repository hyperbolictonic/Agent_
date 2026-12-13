import { ChevronDownIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { MetaText } from '@/components/common'
import { AgentAvatar } from '@/components/shell/agent-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { LEAD, type SpeakAsOption } from './speak-as-options'

/** What the control says: who answers next, spelled out in full. */
function choiceText(option: SpeakAsOption): string {
  return option.value === LEAD
    ? label('chat.replyAgent.lead', { name: option.name })
    : label('chat.replyAgent.next', { name: option.name })
}

/** The tooltip and accessible name: the choice, then what a click does. */
function triggerTitle(option: SpeakAsOption, leadKnown: boolean): string {
  if (!leadKnown) return label('chat.replyAgent.waiting')
  const change = label('chat.replyAgent.change')
  return `${label('chat.replyAgent')}: ${choiceText(option)} — ${change}`
}

/** The speaker's avatar, decorative because the name is read out separately. */
function OptionAvatar({ option }: { option: SpeakAsOption }): React.JSX.Element {
  return (
    <span aria-hidden className="flex shrink-0">
      <AgentAvatar
        size="sm"
        name={option.name}
        color={option.color}
        src={option.src}
        background={option.background}
        badge={option.badge}
      />
    </span>
  )
}

/**
 * What the trigger shows: the speaker, their name, and a chevron. The name is
 * the whole point of the change - an avatar alone never said who answers next -
 * so it is clamped tighter in a narrow column rather than dropped, keeping the
 * identity textual exactly where the avatar is least distinguishable.
 */
function TriggerFace({ option }: { option: SpeakAsOption }): React.JSX.Element {
  return (
    <>
      <span className="relative flex shrink-0">
        <OptionAvatar option={option} />
        {option.value === LEAD ? null : (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary ring-1 ring-background"
          />
        )}
      </span>
      <span className="max-w-28 truncate @max-[22rem]:max-w-14">{option.name}</span>
      <ChevronDownIcon aria-hidden className="size-3.5 text-muted-foreground" />
    </>
  )
}

/**
 * One menu row: the avatar, the name over at most two lines, and the handle
 * beneath it. A long name keeps its identity instead of losing its tail to an
 * ellipsis; only the handle truncates, and only if the column is that narrow.
 */
function OptionRow({ option }: { option: SpeakAsOption }): React.JSX.Element {
  const lead = option.value === LEAD
  return (
    <DropdownMenuRadioItem value={option.value} closeOnClick className="items-start gap-2 py-1.5">
      <OptionAvatar option={option} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 break-words">{option.name}</span>
        <MetaText className="truncate">
          {lead
            ? label('chat.replyAgent.leadDetail', { handle: option.handle })
            : `@${option.handle}`}
        </MetaText>
      </span>
    </DropdownMenuRadioItem>
  )
}

/**
 * When to use: pick a roster participant to answer the next message, beside the
 * composer's send button. Rendered only when the session offers a choice.
 */
export function SpeakAsSelect({
  options,
  value,
  disabled,
  leadKnown,
  onChange
}: {
  options: SpeakAsOption[]
  value: string
  disabled: boolean
  /** False until an agent id is known: nothing could be restored from a pick. */
  leadKnown: boolean
  onChange: (value: string) => void
}): React.JSX.Element | null {
  const current = options.find((option) => option.value === value) ?? options[0]
  if (!current) return null
  const title = triggerTitle(current, leadKnown)
  const heading = label('chat.replyAgent.menu')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled || !leadKnown}
        aria-label={title}
        title={title}
        render={<Button variant="outline" />}
      >
        <TriggerFace option={current} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="end"
        aria-label={heading}
        className="max-h-80 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <DropdownMenuRadioGroup
          value={current.value}
          onValueChange={(next: string) => onChange(next)}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>{heading}</DropdownMenuLabel>
            {options.map((option) => (
              <OptionRow key={option.value} option={option} />
            ))}
          </DropdownMenuGroup>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
