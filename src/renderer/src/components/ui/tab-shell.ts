import { cn } from 'cn'

/**
 * The physical tab silhouette shared by the terminal strip and the conversation
 * strip: a right-leaning trapezoid with a rounded top. Only colour changes, and
 * none of them under reduced motion.
 */
export const TAB_SHELL =
  'absolute inset-0 -skew-x-[9deg] rounded-t-[4px] border transition-colors duration-150 motion-reduce:transition-none'

/** The shell's colour, one entry per resting state, plus the merge edge. */
export const TAB_TINT = {
  /** The selected tab, taking the panel's own fill. */
  active: 'border-border/70 bg-background',
  /** A resting tab, lifting while its chip is hovered. */
  idle: 'border-border/40 bg-muted/70 group-hover:bg-muted',
  /** Picked for a strip action rather than selected. */
  selected: 'border-foreground/30 bg-accent/60',
  /** Drop the bottom edge so an active tab joins the panel below it. */
  merged: 'border-b-0'
} as const

/**
 * The colour half of a tab shell. `merged` applies only to the active tab: an
 * idle tab keeps its bottom edge. A group tint supplies its own classes and
 * composes `TAB_TINT.merged` directly instead of calling this.
 */
export function tabShellTint(state: {
  active: boolean
  /** Picked for a group action; shown with a tinted shell. */
  selected?: boolean
  /** The strip sits on the panel, so the active tab can lose its bottom edge. */
  merged?: boolean
}): string {
  const tint = state.active ? TAB_TINT.active : state.selected ? TAB_TINT.selected : TAB_TINT.idle
  return cn(tint, state.active && state.merged && TAB_TINT.merged)
}

/** The label face inside a shell: one truncated line, ring inset for scrolling strips. */
export const TAB_FACE =
  'relative z-10 flex h-full min-w-0 flex-1 cursor-default items-center gap-1 rounded-sm pr-1 pl-2 text-[10.5px] leading-[14px] outline-none'

/** A tab's close target, always a sibling of the tab so neither activates the other. */
export const TAB_CLOSE =
  'relative z-10 mr-1 grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-background/60 hover:text-foreground'

/** A close target held back until its chip is hovered; the active tab always shows it. */
export const TAB_CLOSE_IDLE =
  'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
