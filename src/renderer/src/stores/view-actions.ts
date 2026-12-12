import type { AppState } from './app-state'

type SetState = (partial: Partial<AppState> | ((state: AppState) => Partial<AppState>)) => void

/** Navigation, panel and selection setters; no IO, no model turns. */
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
    }
  }
}
