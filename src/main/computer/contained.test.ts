import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { insideRoot } from './contained'

describe('insideRoot', () => {
  it('accepts the root itself and paths inside it', () => {
    const root = resolve('work', 'bot')
    expect(insideRoot(root, root)).toBe(true)
    expect(insideRoot(root, join(root, 'notes', 'todo.md'))).toBe(true)
  })

  it('rejects sibling and outside paths, including prefix look-alikes', () => {
    const root = resolve('work', 'bot')
    expect(insideRoot(root, resolve('work', 'bot-eviltwin'))).toBe(false)
    expect(insideRoot(root, resolve('elsewhere', 'file'))).toBe(false)
  })

  it('does not mistake a longer name for a subfolder', () => {
    const root = join('tmp', 'bot')
    expect(insideRoot(root, `${root}files`)).toBe(false)
    expect(insideRoot(root, join(root, 'files'))).toBe(true)
  })
})
