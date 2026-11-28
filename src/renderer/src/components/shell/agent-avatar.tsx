import { Avatar, AvatarFallback } from '@/components/ui/avatar'

/** Neutral colour used for OpenCode agents. */
export const OPEN_CODE_COLOR = '#6366f1'

function readableText(hex: string): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#0a0a0a' : '#ffffff'
}

/** Circular agent identity with an optional source badge. */
export function AgentAvatar({
  name,
  color,
  badge,
  size = 'sm'
}: {
  name: string
  color: string
  badge?: string
  size?: 'sm' | 'default' | 'lg'
}): React.JSX.Element {
  return (
    <Avatar size={size} aria-label={name}>
      <AvatarFallback
        className="font-semibold"
        style={{ backgroundColor: color, color: readableText(color) }}
      >
        {name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
      {badge ? (
        <span
          aria-hidden
          className="absolute -right-1 -bottom-1 z-10 inline-flex h-3 min-w-3.5 items-center justify-center rounded-full bg-foreground px-0.5 text-[8px] leading-none font-bold text-background ring-1 ring-background"
        >
          {badge}
        </span>
      ) : null}
    </Avatar>
  )
}
