import { describe, expect, it } from 'vitest'
import {
  domainOf,
  findingsIn,
  isPlaceholderAddress,
  isPlaceholderUser
} from './check-doc-hygiene.mjs'

const rules = (text) => findingsIn(text).map((finding) => finding.rule)

describe('doc hygiene: addresses', () => {
  it('reads the domain, ignoring the local part', () => {
    expect(domainOf('Some.One@Example.COM')).toBe('example.com')
  })

  it('treats a documentation domain as a placeholder', () => {
    for (const address of ['you@example.com', 'a@example.org', 'b@example.invalid', 'x@test']) {
      expect(isPlaceholderAddress(address)).toBe(true)
    }
  })

  it('treats a real mailbox as a finding, and reports its line', () => {
    const found = findingsIn('line one\nmail me at someone@gmail.com\n')
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ rule: 'email', value: 'someone@gmail.com', line: 2 })
  })

  it('accepts an exact allowance passed in, without widening the domain list', () => {
    const allow = new Set(['known@their-org.com'])
    expect(findingsIn('known@their-org.com', allow)).toHaveLength(0)
    expect(findingsIn('other@their-org.com')).toHaveLength(1)
  })

  it('does not mistake a lockfile URL for an address', () => {
    expect(findingsIn('see https://github.com/owner/repo for details')).toHaveLength(0)
  })
})

describe('doc hygiene: home paths', () => {
  it('refuses a Windows home path in either slash style', () => {
    expect(rules('open C:\\Users\\mike\\app')).toEqual(['windows-home'])
    expect(rules('open C:/Users/mike/app')).toEqual(['windows-home'])
  })

  it('refuses a macOS home path once, not twice', () => {
    // The macOS rule must not re-read the tail of a Windows path.
    expect(rules('C:\\Users\\mike\\app')).toEqual(['windows-home'])
    expect(rules('~/Library, and /Users/mike/Library')).toEqual(['macos-home'])
  })

  it('refuses Linux and WSL home paths', () => {
    expect(rules('/home/mike/.config')).toEqual(['linux-home'])
    expect(rules('/mnt/c/Users/mike/AppData')).toEqual(['wsl-home'])
  })

  it('allows a placeholder account, because a document still shows a command', () => {
    expect(isPlaceholderUser('user')).toBe(true)
    expect(rules('C:\\Users\\user\\app and /home/username/x')).toEqual([])
  })

  it('keeps the repository root and generic system paths out of the rule', () => {
    expect(rules('src/renderer/src/components and C:\\Program Files\\Git')).toEqual([])
    expect(rules('the workspace at ./out and ~/.ssh')).toEqual([])
  })
})

describe('doc hygiene: reporting', () => {
  it('sorts findings by line so a reader fixes them top to bottom', () => {
    const found = findingsIn('/home/mike/a\n\nx@real.io\n')
    expect(found.map((finding) => finding.line)).toEqual([1, 3])
  })

  it('reports each path once even when one line holds several', () => {
    const found = findingsIn('/Users/mike/a /Users/mike/b')
    expect(found.filter((finding) => finding.rule === 'macos-home')).toHaveLength(2)
  })
})
