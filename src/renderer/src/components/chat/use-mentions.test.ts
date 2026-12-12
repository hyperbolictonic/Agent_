import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { draftText, useDraftStore } from '../../stores/draft-store'
import { SLASH_COMMANDS } from './commands'
import { useMentions } from './use-mentions'

/**
 * The part of `ComposerInput` that restores a draft: the store's entry seeds
 * `useMentions`. The rendered span exposes the text and caret the composer
 * would show. A full composer mount needs a DOM renderer this repo does not
 * install, so this pins the same wiring at the hook boundary.
 */
function DraftProbe({ sessionID }: { sessionID: string }): ReactElement {
  const { text, caret } = useMentions([], [], SLASH_COMMANDS, {
    initial: draftText(useDraftStore.getState().drafts, sessionID)
  })
  return createElement('span', { 'data-caret': caret }, text)
}

function render(sessionID: string): string {
  return renderToStaticMarkup(createElement(DraftProbe, { sessionID }))
}

describe('composer draft restore', () => {
  beforeEach(() => {
    useDraftStore.setState({ drafts: {} })
  })

  it('shows the stored draft with the caret after its last character', () => {
    useDraftStore.getState().setDraft('ses_a', 'hello there')
    expect(render('ses_a')).toBe('<span data-caret="11">hello there</span>')
  })

  it('starts empty when the session has no draft', () => {
    expect(render('ses_b')).toBe('<span data-caret="0"></span>')
  })

  it('restores each session its own draft', () => {
    useDraftStore.getState().setDraft('ses_a', 'draft a')
    useDraftStore.getState().setDraft('ses_b', 'draft b')
    expect(render('ses_a')).toBe('<span data-caret="7">draft a</span>')
    expect(render('ses_b')).toBe('<span data-caret="7">draft b</span>')
  })

  it('restores a whitespace-only draft as typed, so Send stays disabled on trim', () => {
    useDraftStore.getState().setDraft('ses_a', '  ')
    const html = render('ses_a')
    expect(html).toBe('<span data-caret="2">  </span>')
    expect('  '.trim()).toBe('')
  })
})
