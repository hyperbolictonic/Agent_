import { create } from 'zustand'

const KEY = 'agent.session-links'

/** How a relayed message reaches a working session. */
export type LinkDelivery = 'queue' | 'steer'

/** One session linked to the chat you are working in. */
export interface SessionLink {
  /** The session you are chatting in. */
  ownerID: string
  /** The session it is linked to. */
  sessionID: string
  title: string
  delivery: LinkDelivery
  /** Set when the link was created by a handoff into a project. */
  projectID?: string
}

interface LinkState {
  links: Record<string, SessionLink>

  link(
    ownerID: string,
    sessionID: string,
    title: string,
    delivery?: LinkDelivery,
    projectID?: string
  ): void
  setDelivery(ownerID: string, delivery: LinkDelivery): void
  fork(ownerID: string): Promise<void>
  unlink(ownerID: string): void
}

function read(): Record<string, SessionLink> {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    if (!parsed || typeof parsed !== 'object') return {}
    for (const link of Object.values(parsed) as SessionLink[]) {
      if (link.delivery !== 'steer') link.delivery = 'queue'
    }
    return parsed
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

  link(ownerID, sessionID, title, delivery, projectID) {
    if (!ownerID || !sessionID || ownerID === sessionID) return
    const previous = get().links[ownerID]
    const same = previous?.sessionID === sessionID
    const next = {
      ...get().links,
      [ownerID]: {
        ownerID,
        sessionID,
        title,
        delivery: delivery ?? (same ? previous.delivery : 'queue'),
        projectID: projectID ?? (same ? previous.projectID : undefined)
      }
    }
    set({ links: next })
    write(next)
  },

  setDelivery(ownerID, delivery) {
    const current = get().links[ownerID]
    if (!current || current.delivery === delivery) return
    const next = { ...get().links, [ownerID]: { ...current, delivery } }
    set({ links: next })
    write(next)
  },

  /**
   * Copy the linked session and link the copy to this chat. Routed through
   * `createFork` so the app records where the copy came from, like every other fork.
   */
  async fork(ownerID) {
    const current = get().links[ownerID]
    if (!current) return
    const child = await window.api.createFork({ sessionID: current.sessionID, mode: 'history' })
    get().link(ownerID, child.id, child.title)
  },

  unlink(ownerID) {
    const next = { ...get().links }
    delete next[ownerID]
    set({ links: next })
    write(next)
  }
}))
