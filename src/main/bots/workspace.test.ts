import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Bot } from '../../shared/types'
import { buildAgentsDocument, scaffoldWorkspace, upsertImagesRule } from './workspace'

const bot: Bot = {
  id: 'bot-1',
  name: 'Ada',
  color: '#f97316',
  createdAt: 0,
  workspace: 'C:/tmp/ada',
  profile: { roleID: 'personal-assistant', skillIDs: [] }
}

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('buildAgentsDocument', () => {
  it('starts with the identity and working rules', () => {
    const document = buildAgentsDocument(bot)
    expect(document.startsWith('# Ada')).toBe(true)
    expect(document).toContain('## Working rules')
    expect(document).not.toContain('## Standing instructions')
  })

  it("says work in another repo or session is not this agent's to start", () => {
    const document = buildAgentsDocument(bot)
    expect(document).toContain('another repo or session is not yours to start')
    expect(document).toContain('which session should take it')
  })

  it('inserts standing instructions before the working rules', () => {
    const document = buildAgentsDocument(bot, '  Review code for regressions.  ')
    expect(document).toContain('## Standing instructions\n\nReview code for regressions.\n')
    expect(document.indexOf('## Standing instructions')).toBeLessThan(
      document.indexOf('## Working rules')
    )
  })

  it('ignores instructions that are only whitespace', () => {
    expect(buildAgentsDocument(bot, '   ')).not.toContain('## Standing instructions')
  })

  it('names the images folder under the working rules', () => {
    const folder = join('D:', 'Pictures', 'Agent images')
    const document = buildAgentsDocument(bot, undefined, folder)
    expect(document).toContain(`- Save images you generate to \`${folder}\`.`)
    expect(document.indexOf('Save images')).toBeGreaterThan(document.indexOf('## Working rules'))
  })

  it('says nothing about images when no folder is known', () => {
    expect(buildAgentsDocument(bot)).not.toContain('Save images')
    expect(buildAgentsDocument(bot, 'Review code.', '  ')).not.toContain('Save images')
  })
})

describe('scaffoldWorkspace', () => {
  it('writes the resolved images folder into a new workspace', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'bot-workspace-'))
    roots.push(folder)
    const images = join(folder, 'images')

    await scaffoldWorkspace({ ...bot, workspace: folder }, undefined, images)

    expect(await readFile(join(folder, 'AGENTS.md'), 'utf8')).toContain(
      `- Save images you generate to \`${images}\`.`
    )
  })
})

describe('upsertImagesRule', () => {
  it('appends the rule to an existing document, keeping what the user wrote', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'bot-workspace-'))
    roots.push(folder)
    const file = join(folder, 'AGENTS.md')
    await writeFile(file, '# House rules\n\nBe brief.\n', 'utf8')

    await upsertImagesRule(file, join(folder, 'images'))

    const text = await readFile(file, 'utf8')
    expect(text).toContain('Be brief.')
    expect(text).toContain(`- Save images you generate to \`${join(folder, 'images')}\`.`)
    expect(text.match(/agent-platform:images:begin/g)).toHaveLength(1)
  })

  it('replaces the block when the folder changes instead of adding a second one', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'bot-workspace-'))
    roots.push(folder)
    const file = join(folder, 'AGENTS.md')
    await writeFile(file, '# House rules\n', 'utf8')

    await upsertImagesRule(file, join(folder, 'one'))
    await upsertImagesRule(file, join(folder, 'two'))

    const text = await readFile(file, 'utf8')
    expect(text).toContain('two')
    expect(text).not.toContain('one')
    expect(text.match(/agent-platform:images:begin/g)).toHaveLength(1)
  })

  it('leaves a missing file alone and does nothing without a folder', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'bot-workspace-'))
    roots.push(folder)
    const file = join(folder, 'AGENTS.md')

    await upsertImagesRule(file, join(folder, 'images'))
    expect(existsSync(file)).toBe(false)

    await writeFile(file, '# House rules\n', 'utf8')
    await upsertImagesRule(file, undefined)
    expect(await readFile(file, 'utf8')).toBe('# House rules\n')
  })
})
