import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import type { TerminalPalette } from '../../../../shared/settings'
import type { TerminalDataEvent, TerminalOpened } from '../../../../shared/terminal'
import { useColourModeTick } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { terminalTheme } from './terminal-theme'
import {
  EMPTY_FIND_RESULT,
  ScreenSearch,
  type FindDirection,
  type TerminalFindResult
} from './terminal-screen-find'

/** The screen lifecycle shown for one tab. */
export type ScreenStatus = 'opening' | 'ready' | 'exited' | 'error'

/** Flags the view owns; the screen reads them so late async work can check. */
export interface ScreenFlags {
  active: boolean
  focusOnActivate: boolean
}

/** State the screen reports back to React. */
export interface ScreenHooks {
  session: (value: TerminalOpened) => void
  status: (value: ScreenStatus) => void
  exitCode: (value: number | null) => void
  error: (value: string | null) => void
  /** The find counts this screen's search addon reports. */
  findResults: (value: TerminalFindResult) => void
  /** The user pressed Ctrl/Cmd+F inside this terminal. */
  openFind: () => void
}

/**
 * True when focus is still in the tools column, so moving it to the shell is
 * not stealing it from the chat or another pane.
 */
function ownsFocus(element: HTMLElement): boolean {
  const active = document.activeElement
  if (!active || active === document.body) return true
  const root = element.closest('#tool-panel') ?? element.closest('.panel-column')
  return Boolean(root?.contains(active))
}

/** True when the terminal find input owns focus; shell focus must not steal it. */
function findInputFocused(): boolean {
  const active = document.activeElement
  return active instanceof HTMLElement && active.closest('[data-terminal-find]') !== null
}

/** Copy the xterm selection to the clipboard. */
function copyTerm(term: Terminal): void {
  const text = term.getSelection()
  if (text) void navigator.clipboard.writeText(text)
}

/** Paste the clipboard into the shell. */
function pasteTerm(term: Terminal): void {
  void navigator.clipboard
    .readText()
    .then((text) => {
      if (text) term.paste(text)
    })
    .catch(() => undefined)
}

/** True for parsed http(s) URLs; every other string never navigates. */
function isWebLink(uri: string): boolean {
  try {
    return /^https?:$/.test(new URL(uri).protocol)
  } catch {
    return false
  }
}

/** Apply a palette to one running terminal without restarting it. */
function paintTheme(term: Terminal, palette: TerminalPalette): void {
  term.options.theme = terminalTheme(palette)
}

/** One tab's xterm, its IPC wiring, and the focus rules for that screen. */
export class TerminalScreen {
  readonly term: Terminal
  /** This screen's find: one search addon, disposed with the screen. */
  readonly search = new ScreenSearch()
  private readonly fit = new FitAddon()
  private readonly attachID = crypto.randomUUID()
  private readonly cleanups: (() => void)[] = []
  private readonly pending: TerminalDataEvent[] = []
  private readonly expected: Element | null
  private lastSeq = 0
  private attached = false
  private disposed = false
  private focusFrame = 0

  constructor(
    private readonly element: HTMLElement,
    private readonly id: string,
    origin: HTMLElement | null,
    private readonly flags: ScreenFlags,
    private readonly hooks: ScreenHooks,
    palette: TerminalPalette
  ) {
    this.expected = origin ?? document.activeElement
    this.term = new Terminal({
      theme: terminalTheme(palette),
      fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
      fontSize: 12,
      lineHeight: 1.25,
      cursorBlink: true,
      scrollback: 5000,
      macOptionIsMeta: true,
      // The search addon highlights matches through xterm's decoration API.
      allowProposedApi: true
    })
    this.term.loadAddon(this.fit)
    this.term.open(element)
    element.querySelector('.xterm-viewport')?.classList.add('thin-scrollbar')
    this.bindClipboard()
    this.subscribe()
    const links = new WebLinksAddon((_event, uri) => {
      if (isWebLink(uri)) void window.api.openExternal(uri)
    })
    this.term.loadAddon(links)
    this.cleanups.push(
      () => links.dispose(),
      this.search.bind(this.term, (value) => this.hooks.findResults(value)),
      () => this.search.dispose()
    )
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === 0) return
      this.fit.fit()
    })
    observer.observe(element)
    this.cleanups.push(() => observer.disconnect())
    if (element.clientWidth > 0) this.fit.fit()
    this.attach()
  }

  /** Restart the shell and replay its fresh screen once the new PTY answers. */
  restart(): void {
    const expected = document.activeElement
    void window.api.restartTerminal({ id: this.id, attachID: this.attachID }).then((opened) => {
      if (!opened || this.disposed) return
      this.lastSeq = opened.seq
      this.term.reset()
      this.search.clear()
      this.hooks.findResults(EMPTY_FIND_RESULT)
      if (opened.buffer) this.term.write(opened.buffer)
      this.hooks.session(opened)
      this.hooks.exitCode(opened.exitCode)
      this.hooks.status(opened.exited ? 'exited' : 'ready')
      this.focusFrame = requestAnimationFrame(() => {
        if (this.disposed || !this.flags.active || findInputFocused()) return
        if (document.activeElement !== expected || !ownsFocus(this.element)) return
        this.term.focus()
      })
    })
  }

  focusIfRequested(): void {
    if (this.disposed) return
    cancelAnimationFrame(this.focusFrame)
    this.focusFrame = requestAnimationFrame(() => {
      if (this.disposed || findInputFocused()) return
      if (!this.holdsFocus()) return
      if (!this.flags.active || !this.flags.focusOnActivate) return
      if (!ownsFocus(this.element)) return
      this.term.focus()
    })
  }

  /**
   * True when focus is where the request expected it. A split button that
   * becomes disabled at the pane limit drops focus to the body; that is still
   * the same intent, so the new shell may take it.
   */
  private holdsFocus(): boolean {
    if (document.activeElement === this.expected) return true
    const expected = this.expected
    if (document.activeElement !== document.body) return false
    return expected instanceof HTMLButtonElement && expected.isConnected && expected.disabled
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.focusFrame)
    for (const cleanup of this.cleanups) cleanup()
    this.cleanups.length = 0
    window.api.detachTerminal({ id: this.id, attachID: this.attachID })
    this.term.dispose()
  }

  private bindClipboard(): void {
    this.term.attachCustomKeyEventHandler((event) => {
      if (event.type !== 'keydown') return true
      if (event.ctrlKey && event.shiftKey) {
        const key = event.key.toLowerCase()
        if (key === 'c') {
          copyTerm(this.term)
          return false
        }
        if (key === 'v') {
          pasteTerm(this.term)
          return false
        }
      }
      // Ctrl/Cmd+F inside this terminal opens its own find bar.
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'f'
      ) {
        if (!this.flags.active) return true
        this.hooks.openFind()
        return false
      }
      return true
    })
  }

  private subscribe(): void {
    this.cleanups.push(window.api.onTerminalData((event) => this.receive(event)))
    this.cleanups.push(
      window.api.onTerminalExit((event) => {
        if (event.id !== this.id) return
        this.hooks.exitCode(event.exitCode)
        this.hooks.status('exited')
      })
    )
    const input = this.term.onData((data) => window.api.writeTerminal({ id: this.id, data }))
    const resize = this.term.onResize(({ cols, rows }) =>
      window.api.resizeTerminal({ id: this.id, cols, rows })
    )
    this.cleanups.push(
      () => input.dispose(),
      () => resize.dispose()
    )
  }

  private attach(): void {
    window.api
      .attachTerminal({
        id: this.id,
        cols: this.term.cols,
        rows: this.term.rows,
        attachID: this.attachID
      })
      .then((opened) => this.apply(opened))
      .catch((cause: unknown) => {
        if (this.disposed) return
        this.hooks.error(cause instanceof Error ? cause.message : String(cause))
        this.hooks.status('error')
      })
  }

  private apply(opened: TerminalOpened): void {
    if (this.disposed) {
      window.api.detachTerminal({ id: opened.id, attachID: this.attachID })
      return
    }
    this.attached = true
    this.lastSeq = opened.seq
    this.term.clear()
    if (opened.buffer) this.term.write(opened.buffer)
    for (const event of this.pending) this.receive(event)
    this.pending.length = 0
    this.hooks.session(opened)
    this.hooks.exitCode(opened.exitCode)
    this.hooks.status(opened.exited ? 'exited' : 'ready')
    this.focusIfRequested()
  }

  private receive(event: TerminalDataEvent): void {
    if (!this.attached) {
      this.pending.push(event)
      return
    }
    if (event.id !== this.id || event.seq <= this.lastSeq) return
    this.lastSeq = event.seq
    this.term.write(event.data)
  }
}

/** The React surface of one xterm screen. */
export interface TerminalScreenApi {
  container: RefObject<HTMLDivElement | null>
  session: TerminalOpened | null
  status: ScreenStatus
  exitCode: number | null
  error: string | null
  copy: () => void
  paste: () => void
  clear: () => void
  restart: () => void
  /** The find counts reported by this screen's search addon. */
  findResult: TerminalFindResult
  /** Bumped each time the user presses Ctrl/Cmd+F inside this terminal. */
  findRequest: number
  search: (query: string, direction: FindDirection) => void
  clearFind: () => void
  /** Focus the shell after the find bar closes, only while the pane is active. */
  focusShell: () => void
}

/** The find side of one screen: counts, the open request and shell focus. */
interface TerminalScreenFind {
  result: TerminalFindResult
  request: number
  report: (value: TerminalFindResult) => void
  openFind: () => void
  search: (query: string, direction: FindDirection) => void
  clear: () => void
  focusShell: () => void
}

/** The React state of one screen's find, wired to its search addon. */
function useTerminalScreenFind(
  screen: RefObject<TerminalScreen | null>,
  flags: RefObject<ScreenFlags>
): TerminalScreenFind {
  const [result, setFindResult] = useState<TerminalFindResult>(EMPTY_FIND_RESULT)
  const [request, setFindRequest] = useState(0)
  const report = useCallback((value: TerminalFindResult) => setFindResult(value), [])
  const openFind = useCallback(() => setFindRequest((value) => value + 1), [])
  const search = useCallback(
    (query: string, direction: FindDirection) => screen.current?.search.run(query, direction),
    [screen]
  )
  const clear = useCallback(() => screen.current?.search.clear(), [screen])
  const focusShell = useCallback(() => {
    const instance = screen.current
    if (!instance || !flags.current.active) return
    instance.term.focus()
  }, [screen, flags])
  return { result, request, report, openFind, search, clear, focusShell }
}

/** Repaint one screen's theme when the palette setting or colour mode changes. */
function useTerminalThemeEffect(screen: RefObject<TerminalScreen | null>): void {
  const palette = useAppStore((state) => state.terminalPalette)
  const modeTick = useColourModeTick()
  useEffect(() => {
    const instance = screen.current
    if (instance) paintTheme(instance.term, palette)
  }, [screen, palette, modeTick])
}

/** Mount one tab's xterm and expose its controls to React. */
export function useTerminalScreen(input: {
  id: string
  active: boolean
  focusOnActivate: boolean
  focusOrigin: HTMLElement | null
}): TerminalScreenApi {
  const container = useRef<HTMLDivElement>(null)
  const screen = useRef<TerminalScreen | null>(null)
  const flags = useRef<ScreenFlags>({
    active: input.active,
    focusOnActivate: input.focusOnActivate
  })
  const origin = useRef(input.focusOrigin)
  const [session, setSession] = useState<TerminalOpened | null>(null)
  const [status, setStatus] = useState<ScreenStatus>('opening')
  const [exitCode, setExitCode] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  useTerminalThemeEffect(screen)
  const find = useTerminalScreenFind(screen, flags)

  useEffect(() => {
    const element = container.current
    if (!element) return
    const instance = new TerminalScreen(
      element,
      input.id,
      origin.current,
      flags.current,
      {
        session: setSession,
        status: setStatus,
        exitCode: setExitCode,
        error: setError,
        findResults: find.report,
        openFind: find.openFind
      },
      // New terminals start with the palette as it is right now.
      useAppStore.getState().terminalPalette
    )
    screen.current = instance
    return () => {
      instance.dispose()
      screen.current = null
    }
  }, [input.id, find.report, find.openFind])

  useEffect(() => {
    flags.current.active = input.active
    flags.current.focusOnActivate = input.focusOnActivate
    if (input.active && input.focusOnActivate) screen.current?.focusIfRequested()
  }, [input.active, input.focusOnActivate])

  const copy = useCallback(() => {
    const term = screen.current?.term
    if (term) copyTerm(term)
  }, [])
  const paste = useCallback(() => {
    const term = screen.current?.term
    if (term) pasteTerm(term)
  }, [])
  const clear = useCallback(() => screen.current?.term.clear(), [])
  const restart = useCallback(() => screen.current?.restart(), [])

  return {
    container,
    session,
    status,
    exitCode,
    error,
    copy,
    paste,
    clear,
    restart,
    findResult: find.result,
    findRequest: find.request,
    search: find.search,
    clearFind: find.clear,
    focusShell: find.focusShell
  }
}
