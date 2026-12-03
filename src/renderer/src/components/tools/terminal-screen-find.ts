import {
  SearchAddon,
  type ISearchDecorationOptions,
  type ISearchResultChangeEvent
} from '@xterm/addon-search'
import type { Terminal } from '@xterm/xterm'
import { terminalSearchColors } from './terminal-theme'

/** The find counts one screen reports to React. */
export interface TerminalFindResult {
  /** The active match, -1 when there is none or the highlight limit was hit. */
  index: number
  /** The total number of matches the addon found. */
  count: number
}

/** The result state before any search ran. */
export const EMPTY_FIND_RESULT: TerminalFindResult = { index: -1, count: 0 }

/** Which way a find bar searches. */
export type FindDirection = 'next' | 'previous'

/**
 * One screen's search addon: one per terminal, disposed with the screen.
 * @primitive One terminal's search addon; the screen owns the surface.
 */
export class ScreenSearch {
  private readonly addon = new SearchAddon()
  private term: Terminal | null = null

  /** Bind the addon to its terminal and report result changes to React. */
  bind(term: Terminal, report: (value: TerminalFindResult) => void): () => void {
    this.term = term
    this.addon.activate(term)
    const listener = this.addon.onDidChangeResults((event: ISearchResultChangeEvent) =>
      report({ index: event.resultIndex, count: event.resultCount })
    )
    return () => listener.dispose()
  }

  /** Search the scrollback in one direction, highlighting every match. */
  run(query: string, direction: FindDirection): void {
    if (!this.term || !query) return
    const options = {
      decorations: terminalSearchColors() as unknown as ISearchDecorationOptions
    }
    if (direction === 'previous') this.addon.findPrevious(query, options)
    else this.addon.findNext(query, options)
  }

  /** Drop the decorations after the bar closes or the shell restarts. */
  clear(): void {
    this.addon.clearDecorations()
  }

  dispose(): void {
    this.addon.dispose()
  }
}
