import type { GroupColor } from './terminal-groups'

/** The pale tint behind a group's child tabs; active is stronger than idle. */
export const GROUP_TAB_TINT: Record<GroupColor, { active: string; idle: string }> = {
  'chart-1': {
    active: 'border-[var(--chart-1)]/60 bg-[var(--chart-1)]/20',
    idle: 'border-[var(--chart-1)]/30 bg-[var(--chart-1)]/10 group-hover:bg-[var(--chart-1)]/15'
  },
  'chart-2': {
    active: 'border-[var(--chart-2)]/60 bg-[var(--chart-2)]/20',
    idle: 'border-[var(--chart-2)]/30 bg-[var(--chart-2)]/10 group-hover:bg-[var(--chart-2)]/15'
  },
  'chart-3': {
    active: 'border-[var(--chart-3)]/60 bg-[var(--chart-3)]/20',
    idle: 'border-[var(--chart-3)]/30 bg-[var(--chart-3)]/10 group-hover:bg-[var(--chart-3)]/15'
  },
  'chart-5': {
    active: 'border-[var(--chart-5)]/60 bg-[var(--chart-5)]/20',
    idle: 'border-[var(--chart-5)]/30 bg-[var(--chart-5)]/10 group-hover:bg-[var(--chart-5)]/15'
  }
}

/** The collapsed chip's pale wash, so groups stay distinguishable at a glance. */
export const GROUP_CHIP_TINT: Record<GroupColor, string> = {
  'chart-1': 'border-[var(--chart-1)]/40 bg-[var(--chart-1)]/12 group-hover:bg-[var(--chart-1)]/18',
  'chart-2': 'border-[var(--chart-2)]/40 bg-[var(--chart-2)]/12 group-hover:bg-[var(--chart-2)]/18',
  'chart-3': 'border-[var(--chart-3)]/40 bg-[var(--chart-3)]/12 group-hover:bg-[var(--chart-3)]/18',
  'chart-5': 'border-[var(--chart-5)]/40 bg-[var(--chart-5)]/12 group-hover:bg-[var(--chart-5)]/18'
}

/** The pane frame in a group grid; the focused pane takes the brighter edge and glow. */
export const GROUP_PANE_FRAME: Record<GroupColor, { idle: string; focused: string }> = {
  'chart-1': {
    idle: 'border-[var(--chart-1)]/25',
    focused: 'border-[var(--chart-1)]/70 shadow-[0_0_14px_-6px_var(--chart-1)]'
  },
  'chart-2': {
    idle: 'border-[var(--chart-2)]/25',
    focused: 'border-[var(--chart-2)]/70 shadow-[0_0_14px_-6px_var(--chart-2)]'
  },
  'chart-3': {
    idle: 'border-[var(--chart-3)]/25',
    focused: 'border-[var(--chart-3)]/70 shadow-[0_0_14px_-6px_var(--chart-3)]'
  },
  'chart-5': {
    idle: 'border-[var(--chart-5)]/25',
    focused: 'border-[var(--chart-5)]/70 shadow-[0_0_14px_-6px_var(--chart-5)]'
  }
}
