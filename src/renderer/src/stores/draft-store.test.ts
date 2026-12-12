import { beforeEach, describe, expect, it } from 'vitest'
import { draftText, useDraftStore } from './draft-store'

describe('composer drafts', () => {
  beforeEach(() => {
    useDraftStore.setState({ drafts: {} })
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
})
