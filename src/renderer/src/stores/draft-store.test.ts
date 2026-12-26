import { beforeEach, describe, expect, it } from 'vitest'
import { draftText, sessionAttachments, useDraftStore, type DraftAttachment } from './draft-store'

function attachment(id: string): DraftAttachment {
  return {
    id,
    name: `${id}.txt`,
    mime: 'text/plain',
    size: 4,
    uri: `data:text/plain;base64,${btoa(id)}`
  }
}

describe('composer drafts', () => {
  beforeEach(() => {
    useDraftStore.setState({ drafts: {}, attachments: {}, reading: {} })
  })

  it('keeps the text set for a session and reads a missing session as empty', () => {
    useDraftStore.getState().setDraft('ses_a', 'half typed')
    const { drafts } = useDraftStore.getState()
    expect(drafts.ses_a).toBe('half typed')
    expect(draftText(drafts, 'ses_a')).toBe('half typed')
    expect(draftText(drafts, 'ses_missing')).toBe('')
    expect(draftText(drafts, null)).toBe('')
  })

  it('keeps two sessions apart', () => {
    useDraftStore.getState().setDraft('ses_a', 'draft a')
    useDraftStore.getState().setDraft('ses_b', 'draft b')
    useDraftStore.getState().setDraft('ses_a', '')
    const { drafts } = useDraftStore.getState()
    expect(drafts.ses_a).toBeUndefined()
    expect(drafts.ses_b).toBe('draft b')
  })

  it('drops the entry when the composer is emptied', () => {
    useDraftStore.getState().setDraft('ses_a', 'half typed')
    useDraftStore.getState().setDraft('ses_a', '')
    expect('ses_a' in useDraftStore.getState().drafts).toBe(false)
  })

  it('stores whitespace as typed', () => {
    useDraftStore.getState().setDraft('ses_a', '  \n')
    expect(draftText(useDraftStore.getState().drafts, 'ses_a')).toBe('  \n')
  })

  it('leaves the record alone when clearing a session with no draft', () => {
    useDraftStore.getState().setDraft('ses_b', 'draft b')
    const before = useDraftStore.getState().drafts
    useDraftStore.getState().setDraft('ses_a', '')
    expect(useDraftStore.getState().drafts).toBe(before)
  })

  it('keeps attachments per session and drops them individually', () => {
    const store = useDraftStore.getState()
    store.addAttachments('ses_a', [attachment('one'), attachment('two')])
    store.addAttachments('ses_b', [attachment('other')])

    expect(sessionAttachments(useDraftStore.getState().attachments, 'ses_a').map((f) => f.id)).toEqual([
      'one',
      'two'
    ])
    store.removeAttachment('ses_a', 'one')
    expect(sessionAttachments(useDraftStore.getState().attachments, 'ses_a').map((f) => f.id)).toEqual([
      'two'
    ])
    expect(sessionAttachments(useDraftStore.getState().attachments, 'ses_b')).toHaveLength(1)
  })

  it('clears a session attachments without touching another session', () => {
    const store = useDraftStore.getState()
    store.addAttachments('ses_a', [attachment('one')])
    store.addAttachments('ses_b', [attachment('other')])
    store.clearAttachments('ses_a')

    expect(sessionAttachments(useDraftStore.getState().attachments, 'ses_a')).toEqual([])
    expect('ses_a' in useDraftStore.getState().attachments).toBe(false)
    expect(sessionAttachments(useDraftStore.getState().attachments, 'ses_b')).toHaveLength(1)
  })

  it('tracks pending reads per session until every reservation settles', () => {
    const store = useDraftStore.getState()
    store.beginRead('ses_a', 2)
    store.beginRead('ses_b', 1)
    store.endRead('ses_a', 1)

    expect(useDraftStore.getState().reading).toEqual({ ses_a: 1, ses_b: 1 })

    store.endRead('ses_a', 1)
    expect(useDraftStore.getState().reading).toEqual({ ses_b: 1 })
    expect('ses_a' in useDraftStore.getState().reading).toBe(false)
  })
})
