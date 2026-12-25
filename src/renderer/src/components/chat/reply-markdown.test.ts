import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ReplyMarkdown } from './reply-markdown'

const sample = [
  'What landed:',
  '- **12 skills** in `.opencode/skills/`',
  '- Git hooks written and active',
  '',
  'Still manual (installer does not own these files):',
  '1. Add the block to `AGENTS.md`',
  '2. Add the scripts',
  '',
  '### Verification',
  '',
  'Want me to paste the AGENTS.md block now?'
].join('\n')

describe('ReplyMarkdown', () => {
  it('styles section labels, emphasis, inline code and question callouts', () => {
    const html = renderToStaticMarkup(createElement(ReplyMarkdown, { text: sample }))
    expect(html).toMatch(/<p class="[^"]*text-\[var\(--chat-label\)\][^"]*">What landed:<\/p>/)
    expect(html).toContain('font-semibold text-[var(--chat-label)]')
    expect(html).toMatch(/<code class="[^"]*text-\[var\(--chat-tool\)\][^"]*">\.opencode\/skills\/<\/code>/)
    expect(html).toContain('border-[var(--chat-question)]')
    expect(html).toMatch(/<h3 class="[^"]*text-\[var\(--chat-label\)\][^"]*">Verification<\/h3>/)
  })

  it('renders lists with outside markers and shared indentation', () => {
    const html = renderToStaticMarkup(createElement(ReplyMarkdown, { text: sample }))
    expect(html).toMatch(/<ul class="[^"]*list-outside[^"]*list-disc[^"]*ps-5[^"]*">/)
    expect(html).toMatch(/<ol class="[^"]*list-outside[^"]*list-decimal[^"]*ps-5[^"]*">/)
  })
})
