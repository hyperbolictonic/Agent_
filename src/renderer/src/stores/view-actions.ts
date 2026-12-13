import type { AppState } from './app-state'

type SetState = (partial: Partial<AppState> | ((state: AppState) => Partial<AppState>)) => void

/** How long a transient notice stays on screen before it clears itself. */
const NOTICE_MS = 10_000

/** The pending expiry of the notice on screen; a newer notice replaces it. */
let noticeTimer: ReturnType<typeof setTimeout> | null = null

/** Stop the notice's pending expiry, if it has one. */
function stopNoticeTimer(): void {
  if (noticeTimer === null) return
  clearTimeout(noticeTimer)
  noticeTimer = null
}

/** Navigation, panel, selection and notice setters; no IO, no model turns. */
export function createViewActions(
  set: SetState
): Pick<
  AppState,
  | 'setSidebarView'
  | 'setToolPanelTab'
  | 'setSettingsOpen'
  | 'setSettingsSection'
  | 'setNewSessionOpen'
  | 'setSessionQuery'
  | 'setSessionFacets'
  | 'setSessionSort'
  | 'setSessionExpanded'
  | 'selectFile'
  | 'quoteReply'
  | 'clearQuote'
  | 'notify'
  | 'clearNotice'
> {
  return {
    setSidebarView(view) {
      set({ sidebarView: view, settingsOpen: false })
    },

    setToolPanelTab(tab) {
      set({ toolPanelTab: tab })
    },

    setSettingsOpen(open) {
      set({ settingsOpen: open })
    },

    setSettingsSection(section) {
      set({ settingsSection: section })
    },

    setNewSessionOpen(open) {
      set({ newSessionOpen: open })
    },

    setSessionQuery(query) {
      set({ sessionQuery: query })
    },

    setSessionFacets(facets) {
      set({ sessionFacets: facets })
    },

    setSessionSort(sort) {
      set({ sessionSort: sort })
    },

    setSessionExpanded(sessionID, expanded) {
      set((state) => ({
        expandedSessions: { ...state.expandedSessions, [sessionID]: expanded }
      }))
    },

    selectFile(path) {
      set({ selectedFile: path })
    },

    quoteReply(quote) {
      set((state) => ({ quotes: { ...state.quotes, [quote.sessionID]: quote } }))
    },

    clearQuote(sessionID) {
      set((state) => {
        if (!(sessionID in state.quotes)) return {}
        const quotes = { ...state.quotes }
        delete quotes[sessionID]
        return { quotes }
      })
    },

    notify(text) {
      stopNoticeTimer()
      noticeTimer = setTimeout(() => {
        noticeTimer = null
        set({ notice: null })
      }, NOTICE_MS)
      set({ notice: text })
    },

    clearNotice() {
      stopNoticeTimer()
      set({ notice: null })
    }
  }
}
