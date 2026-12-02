import { create } from 'zustand'

const KEY = 'agent.session-links'

/** One session linked to the chat you are working in. */
export interface SessionLink {
  /** The session you are chatting in. */
  ownerID: string
  /** The session it is linked to. */
  sessionID: string
  title: string
}

interface LinkState {
  links: Record<string, SessionLink>

  link(ownerID: string, sessionID: string, title: string): void
  unlink(ownerID: string): void
}

function read(): Record<string, SessionLink> {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function write(links: Record<string, SessionLink>): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(links))
  } catch {
    // The link still applies for this run.
  }
}

/** Session links, keyed by the session you are chatting in. */
export const useLinkStore = create<LinkState>()((set, get) => ({
  links: read(),

  link(ownerID, sessionID, title) {
    if (!ownerID || !sessionID || ownerID === sessionID) return
    const next = { ...get().links, [ownerID]: { ownerID, sessionID, title } }
    set({ links: next })
    write(next)
  },

  unlink(ownerID) {
    const next = { ...get().links }
    delete next[ownerID]
    set({ links: next })
    write(next)
  }
}))
