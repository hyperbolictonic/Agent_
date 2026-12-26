import { create } from 'zustand'

/** A file attached in the composer, before it is sent with a prompt. */
export interface DraftAttachment {
  id: string
  name: string
  mime: string
  size: number
  /** Inline data URL carrying the bytes. */
  uri: string
}

/**
 * Unsent composer text and attachments per session, kept for this app run only.
 * Switching session remounts the composer, so the draft is what it reads back.
 */
interface DraftState {
  drafts: Record<string, string>
  attachments: Record<string, DraftAttachment[]>
  /** Files queued or being read for a session's draft, counted until settled. */
  reading: Record<string, number>

  /** Store what is in the composer. Empty text drops the entry. */
  setDraft(sessionID: string, text: string): void
  /** Add files to a session's next message. */
  addAttachments(sessionID: string, files: DraftAttachment[]): void
  /** Drop one attached file by id. */
  removeAttachment(sessionID: string, id: string): void
  /** Drop every attached file for a session, after sending or on cancel. */
  clearAttachments(sessionID: string): void
  /** Reserve slots for files about to be read. */
  beginRead(sessionID: string, count: number): void
  /** Release slots once files finish reading, successfully or not. */
  endRead(sessionID: string, count: number): void
}

/** The text a composer should start with; no entry reads as empty. */
export function draftText(
  drafts: Record<string, string>,
  sessionID: string | null | undefined
): string {
  if (!sessionID) return ''
  return drafts[sessionID] ?? ''
}

/** The files a composer should show; no entry reads as empty. */
export function sessionAttachments(
  attachments: Record<string, DraftAttachment[]>,
  sessionID: string | null | undefined
): DraftAttachment[] {
  if (!sessionID) return []
  return attachments[sessionID] ?? []
}

/** Composer drafts and attachments, keyed by session id. Ephemeral. */
export const useDraftStore = create<DraftState>()((set, get) => ({
  drafts: {},
  attachments: {},
  reading: {},

  setDraft(sessionID, text) {
    if (!sessionID) return
    const current = get().drafts[sessionID]
    if (text ? current === text : current === undefined) return
    const drafts = { ...get().drafts }
    if (text) drafts[sessionID] = text
    else delete drafts[sessionID]
    set({ drafts })
  },

  addAttachments(sessionID, files) {
    if (!sessionID || files.length === 0) return
    const current = get().attachments[sessionID] ?? []
    set({ attachments: { ...get().attachments, [sessionID]: [...current, ...files] } })
  },

  removeAttachment(sessionID, id) {
    const current = get().attachments[sessionID]
    if (!current?.some((file) => file.id === id)) return
    const remaining = current.filter((file) => file.id !== id)
    const attachments = { ...get().attachments }
    if (remaining.length > 0) attachments[sessionID] = remaining
    else delete attachments[sessionID]
    set({ attachments })
  },

  clearAttachments(sessionID) {
    if (!get().attachments[sessionID]) return
    const attachments = { ...get().attachments }
    delete attachments[sessionID]
    set({ attachments })
  },

  beginRead(sessionID, count) {
    if (!sessionID || count <= 0) return
    const reading = get().reading
    set({ reading: { ...reading, [sessionID]: (reading[sessionID] ?? 0) + count } })
  },

  endRead(sessionID, count) {
    const current = get().reading[sessionID] ?? 0
    if (!sessionID || count <= 0 || current === 0) return
    const remaining = Math.max(0, current - count)
    const reading = { ...get().reading }
    if (remaining > 0) reading[sessionID] = remaining
    else delete reading[sessionID]
    set({ reading })
  }
}))
