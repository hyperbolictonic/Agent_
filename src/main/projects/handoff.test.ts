import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { writeHandoffBrief } from './handoff'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'handoff-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('handoff brief', () => {
  it('writes HANDOFF.md into the project folder with one trailing newline', async () => {
    const folder = await tempFolder()
    await writeHandoffBrief(folder, '# Handoff\n\nShip it.')
    expect(await readFile(join(folder, 'HANDOFF.md'), 'utf8')).toBe('# Handoff\n\nShip it.\n')
  })

  it('does not add a second newline', async () => {
    const folder = await tempFolder()
    await writeHandoffBrief(folder, 'Ship it.\n')
    expect(await readFile(join(folder, 'HANDOFF.md'), 'utf8')).toBe('Ship it.\n')
  })
})
