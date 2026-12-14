import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Project } from '../../shared/project-types'
import type { ResolvedParticipant } from '../chats/registry'
import { applyManagedBlock, writeProjectConfig } from './config'

const roots: string[] = []

async function tempFolder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'project-config-'))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function project(folder: string): Project {
  return {
    id: 'project-1',
    name: 'Site',
    folder,
    brief: 'Ship the launch page.',
    participants: [
      {
        kind: 'agent',
        id: 'bot-1',
        name: 'Ada Lovelace',
        handle: 'ada-lovelace',
        description: 'Writes the copy.',
        spendMode: 'free'
      }
    ],
    createdAt: 0,
    updatedAt: 0
  }
}

function resolved(): ResolvedParticipant[] {
  return [
    {
      participant: project('/tmp').participants[0],
      instructions: 'Write clearly.',
      model: { providerID: 'open', id: 'small' },
      permissions: [{ action: 'read', resource: '*', effect: 'allow' }],
      steps: 4
    }
  ]
}

describe('project config', () => {
  it('preserves existing AGENTS.md content and replaces only its managed block', () => {
    const begin = '<!-- agent-platform:begin -->'
    const end = '<!-- agent-platform:end -->'
    const first = applyManagedBlock('# Repo rules\n', `${begin}\nfirst\n${end}`)
    const second = applyManagedBlock(first, `${begin}\nsecond\n${end}`)
    expect(second).toContain('# Repo rules')
    expect(second).toContain('second')
    expect(second).not.toContain('first')
    expect(second.match(/agent-platform:begin/g)).toHaveLength(1)
  })

  it('writes the roster block and managed agent file', async () => {
    const folder = await tempFolder()
    await writeFile(join(folder, 'AGENTS.md'), '# Repo rules\n', 'utf8')

    await writeProjectConfig(project(folder), [], resolved())

    const document = await readFile(join(folder, 'AGENTS.md'), 'utf8')
    expect(document).toContain('# Repo rules')
    expect(document).toContain('agent-platform:begin')
    expect(document).toContain('@ada-lovelace')
    expect(document).toContain('Ship the launch page.')
    expect(document).toContain(`This project owns \`${folder}\``)
    expect(document).not.toContain('Save images')

    const agent = await readFile(join(folder, '.opencode', 'agents', 'ada-lovelace.md'), 'utf8')
    expect(agent).toContain('mode: all')
    expect(agent).toContain('model: open/small')
    expect(agent).toContain('agent-platform:managed')
  })

  it('names the images folder the resolver picks for the project', async () => {
    const folder = await tempFolder()
    await mkdir(join(folder, 'images'))
    const asked: Array<string | undefined> = []

    await writeProjectConfig(project(folder), [], [], async (projectFolder) => {
      asked.push(projectFolder)
      return join(projectFolder ?? folder, 'images')
    })

    expect(asked).toEqual([folder])
    expect(await readFile(join(folder, 'AGENTS.md'), 'utf8')).toContain(
      `- Save images you generate to \`${join(folder, 'images')}\`.`
    )
  })

  it('refuses to overwrite an unmanaged agent file and removes managed ones', async () => {
    const folder = await tempFolder()
    await mkdir(join(folder, '.opencode', 'agents'), { recursive: true })
    await writeFile(join(folder, '.opencode', 'agents', 'ada-lovelace.md'), 'mine\n', 'utf8')
    await expect(writeProjectConfig(project(folder), [], resolved())).rejects.toThrow(
      'already exists in this project'
    )

    await writeFile(
      join(folder, '.opencode', 'agents', 'ada-lovelace.md'),
      '<!-- agent-platform:managed -->\n',
      'utf8'
    )
    await writeProjectConfig(project(folder), [], [])
    expect(existsSync(join(folder, '.opencode', 'agents', 'ada-lovelace.md'))).toBe(false)
  })
})
