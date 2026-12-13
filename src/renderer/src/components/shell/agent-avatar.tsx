import { cn } from 'cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAgentSettingsStore } from '@/stores/agent-settings-store'

/** Neutral colour used for OpenCode agents. */
export const OPEN_CODE_COLOR = '#6366f1'

const SIZES = {
  xs: 'size-4',
  sm: 'size-6',
  default: 'size-8',
  lg: 'size-10',
  xl: 'size-16'
}

const RADII = {
  xs: 'rounded',
  sm: 'rounded-md',
  default: 'rounded-lg',
  lg: 'rounded-xl',
  xl: 'rounded-2xl'
}

/** Agent identity: a role icon on a background, or the Agent_ mascot by default. */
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
  /** `xs` fits a 24px tab chip; the rest are the row, card and dialog sizes. */
  size?: 'xs' | 'sm' | 'default' | 'lg' | 'xl'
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
    <Avatar
      size={size === 'xs' ? 'default' : size}
      className={size === 'xs' ? SIZES.xs : undefined}
      aria-label={name}
    >
      <AvatarFallback className="p-0.5" style={{ backgroundColor: color }}>
        <img
          src="brand/mascot.png"
          alt=""
          aria-hidden
          draggable={false}
          className="size-full object-contain"
        />
      </AvatarFallback>
      {badgeNode}
    </Avatar>
  )
}
