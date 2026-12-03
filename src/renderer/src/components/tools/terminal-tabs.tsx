import { useRef, type RefObject } from 'react'
import { cn } from 'cn'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { TerminalNewTab } from './terminal-new-tab'
import { TerminalRenameInput } from './terminal-rename-input'
import { TerminalSplitButton } from './terminal-split-button'
import { TerminalTab } from './terminal-tab'
import { TerminalTabOverflow } from './terminal-tab-overflow'
import { TerminalTabRemotes } from './terminal-tab-remotes'
import { useTabFocus } from './use-tab-focus'
import { useTabOverflow, useTabWheel } from './use-tab-overflow'
import { useTabRename } from './use-tab-rename'

interface TabKeyContext {
  tabs: TerminalTabInfo[]
  activeID: string | null
  onSelect: (id: string) => void
  tabRefs: RefObject<Map<string, HTMLDivElement>>
}

/** Roving tab navigation; only events that start on a tab move the selection. */
function handleTabKeys(event: React.KeyboardEvent<HTMLDivElement>, context: TabKeyContext): void {
  if (!(event.target as HTMLElement).closest('[role="tab"]')) return
  const ids = context.tabs.map((tab) => tab.id)
  if (ids.length === 0) return
  const index = context.activeID ? ids.indexOf(context.activeID) : -1
  let next: string | undefined
  if (event.key === 'ArrowRight') next = ids[(index + 1) % ids.length]
  else if (event.key === 'ArrowLeft') next = ids[(index - 1 + ids.length) % ids.length]
  else if (event.key === 'Home') next = ids[0]
  else if (event.key === 'End') next = ids[ids.length - 1]
  else return
  event.preventDefault()
  if (!next) return
  if (next !== context.activeID) context.onSelect(next)
  requestAnimationFrame(() => {
    const element = context.tabRefs.current.get(next)
    element?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  })
}

/**
 * The row of terminal tabs for the active workspace: pick a shell, start one
 * more, rename a tab in place, or close it. Keeping the shells' screens alive
 * is the pane's job; this strip only drives which one is showing.
 */
export function TerminalTabs({
  tabs,
  activeID,
  focusRequest,
  merged,
  canSplit,
  onSelect,
  onCreate,
  onSplit,
  onClose,
  onRename
}: {
  tabs: TerminalTabInfo[]
  activeID: string | null
  /** Bumped by the pane when a close should land focus on the strip. */
  focusRequest: number
  /** True while a single pane owns the strip: the open tab merges into it. */
  merged: boolean
  canSplit: boolean
  onSelect: (id: string) => void
  onCreate: () => void
  onSplit: () => void
  onClose: (id: string) => void
  onRename: (id: string, title: string) => void
}): React.JSX.Element {
  const viewport = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const tabRefs = useRef(new Map<string, HTMLDivElement>())
  const rename = useTabRename(tabRefs, content, onRename)
  const { overflow, nudge, width } = useTabOverflow(viewport, content, tabs.length)
  useTabFocus(activeID, focusRequest, width, tabRefs)
  useTabWheel(viewport)
  const activeTab = tabs.find((tab) => tab.id === activeID) ?? null

  return (
    <div
      className={cn(
        'relative mt-1.5 flex h-7 shrink-0 items-end px-2',
        !merged && 'border-b border-border/60'
      )}
    >
      <div ref={viewport} className="scrollbar-none min-w-0 flex-1 overflow-x-auto px-0.5">
        <div ref={content} className="relative w-max min-w-full">
          <div
            role="tablist"
            aria-label={label('terminal.tabList')}
            aria-orientation="horizontal"
            className="flex items-center gap-0.5"
            onKeyDown={(event) => handleTabKeys(event, { tabs, activeID, onSelect, tabRefs })}
          >
            {tabs.map((tab) => (
              <TerminalTab
                key={tab.id}
                tab={tab}
                active={tab.id === activeID}
                editing={rename.editingID === tab.id}
                merged={merged}
                tabRef={(element) => {
                  if (element) tabRefs.current.set(tab.id, element)
                  else tabRefs.current.delete(tab.id)
                }}
                onSelect={onSelect}
                onClose={onClose}
                onStartRename={rename.start}
              />
            ))}
          </div>
          <TerminalRenameInput rename={rename} />
        </div>
      </div>
      <TerminalTabOverflow left={overflow.left} right={overflow.right} onNudge={nudge} />
      <TerminalSplitButton canSplit={canSplit} onSplit={onSplit} className="ml-1" />
      <TerminalNewTab onCreate={onCreate} />
      <TerminalTabRemotes activeTab={activeTab} onRename={rename.start} onClose={onClose} />
    </div>
  )
}
