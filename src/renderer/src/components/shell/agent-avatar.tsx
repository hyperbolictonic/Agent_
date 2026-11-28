import { cn } from 'cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

/** Neutral colour used for OpenCode agents. */
export const OPEN_CODE_COLOR = '#6366f1'

const SIZES = {
  sm: 'size-6',
  default: 'size-8',
  lg: 'size-10',
  xl: 'size-16'
}

const RADII = {
  sm: 'rounded-md',
  default: 'rounded-lg',
  lg: 'rounded-xl',
  xl: 'rounded-2xl'
}

function readableText(hex: string): string {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#0a0a0a' : '#ffffff'
}

/** Agent identity: a role icon on a background, or initials as a fallback. */
export function AgentAvatar({
  name,
  color,
  src,
  background,
  badge,
  size = 'sm'
}: {
  name: string
  color: string
  src?: string
  background?: string | null
  badge?: string
  size?: 'sm' | 'default' | 'lg' | 'xl'
}): React.JSX.Element {
  const defaultBackground = useAgentSettingsStore((state) => state.defaultAvatarBackground)

  const badgeNode = badge ? (
    <span
      aria-hidden
      className="absolute -right-1 -bottom-1 z-10 inline-flex h-3 min-w-3.5 items-center justify-center rounded-full bg-foreground px-0.5 text-[8px] leading-none font-bold text-background ring-1 ring-background"
    >
      {badge}
    </span>
  ) : null

  if (src) {
    const tile = background === undefined ? defaultBackground : background
    return (
      <span
        role="img"
        aria-label={name}
        className={cn(
          'relative inline-flex shrink-0 select-none',
          SIZES[size],
          tile ? RADII[size] : undefined
        )}
        style={tile ? { backgroundColor: tile } : undefined}
      >
        <img src={src} alt="" aria-hidden draggable={false} className="size-full object-contain" />
        {badgeNode}
      </span>
    )
  }

  return (
    <Avatar size={size} aria-label={name}>
      <AvatarFallback
        className="font-semibold"
        style={{ backgroundColor: color, color: readableText(color) }}
      >
        {name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
      {badgeNode}
    </Avatar>
  )
}
