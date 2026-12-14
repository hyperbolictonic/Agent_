import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Project } from '../../shared/project-types'
import type { Team } from '../../shared/team-types'
import type { Bot, SessionSummary } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import type { ProjectRegistry } from '../projects/registry'
import type { RoleRegistry } from '../roles/registry'
import type { SettingsService } from '../settings'
import type { TeamRegistry } from '../teams/registry'
import { ChatRegistry, buildChatDocument, chatHandle } from './registry'
import { convertSession } from './convert'
import { ChatRunner } from './runner'
import { ChatStore } from './store'

const BOT: Bot = {
  id: 'bot-1',
  name: 'Ada Lovelace',
  color: '#818cf8',
  createdAt: 0,
  workspace: '/tmp/ada',
  profile: {
    roleID: 'coder',
    skillIDs: ['web-research'],
    freeModel: { providerID: 'open', id: 'small' },
    description: 'Reviews changes before a merge.',
    persona: 'Direct and skeptical.',
    steps: 6
  }
}

const SESSION: SessionSummary = {
  id: 'ses_chat',
  botID: BOT.id,
  title: 'Planning',
  createdAt: 0,
  updatedAt: 0
}

describe('buildChatDocument', () => {
  it('routes mechanical work to participants and keeps the conversation here', () => {
    const doc = buildChatDocument(
      'Cost chat',
      [
        {
          kind: 'agent',
          id: BOT.id,
          name: 'Ada',
          handle: 'ada',
          description: 'Implements changes.',
          spendMode: 'free'
        }
      ],
      'Keep it cheap.'
    )

    expect(doc).toContain('## Where work runs')
    expect(doc).toContain('@ada')
    expect(doc).toContain('free models')
    expect(doc).toContain('Do not suggest starting a new chat')
  })

  it('names the images folder once and says nothing without one', () => {
    const roster = [
      {
        kind: 'agent' as const,
        id: BOT.id,
        name: 'Ada',
        handle: 'ada',
        description: 'Implements changes.',
        spendMode: 'free' as const
      }
    ]
    const folder = join('D:', 'Pictures')

    const withFolder = buildChatDocument('Cost chat', roster, undefined, folder)
    expect(withFolder).toContain(`- Save images you generate to \`${folder}\`.`)
    expect(withFolder.match(/Save images/g)).toHaveLength(1)
    expect(buildChatDocument('Cost chat', roster)).not.toContain('Save images')
  })
})

let root: string
let chats: ChatRegistry

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'bot-factory-chats-'))
  chats = new ChatRegistry(new ChatStore(root))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

function fakeBots(): BotRegistry {
  return {
    list: async () => [BOT],
    get: async (id: string) => (id === BOT.id ? BOT : undefined)
  } as unknown as BotRegistry
}

function fakeRoles(): RoleRegistry {
  return {
    get: async () => ({
      id: 'coder',
      name: 'Coder',
      summary: '',
      iconRole: 'coder',
      instructions: 'Write code that reads well.',
      toolPolicy: { read: 'allow' },
      skillIDs: [],
      builtin: true
    })
  } as unknown as RoleRegistry
}

function fakeSettings(): SettingsService {
  return {
    read: async () => ({
      version: 1,
      modules: {},
      showOpenCodeAgents: true,
      disabledAvatarPacks: [],
      defaultAvatarBackground: null,
      defaultSpendMode: 'free' as const
    })
  } as unknown as SettingsService
}

function fakePort(): OpenCodePort {
  return {
    createSession: async (input: { botID: string }) => ({ ...SESSION, botID: input.botID }),
    moveSession: async () => undefined
  } as unknown as OpenCodePort
}

function fakeProjects(project: Project): ProjectRegistry {
  return {
    get: async (id: string) => (id === project.id ? project : undefined),
    list: async () => [project],
    setRoster: async (id: string, participants: Project['participants']) => ({
      ...project,
      id,
      participants
    })
  } as unknown as ProjectRegistry
}

function fakeTeams(teams: Team[]): TeamRegistry {
  return {
    list: async () => teams,
    get: async (id: string) => teams.find((team) => team.id === id)
  } as unknown as TeamRegistry
}

function projectAt(folder: string): Project {
  return {
    id: 'project-1',
    name: 'Site',
    folder,
    brief: 'Ship the launch page.',
    participants: [
      {
        kind: 'agent',
        id: BOT.id,
        name: BOT.name,
        handle: 'ada-lovelace',
        description: 'Reviews changes before a merge.',
        spendMode: 'free'
      }
    ],
    createdAt: 0,
    updatedAt: 0
  }
}

describe('chats', () => {
  it('gives a one-agent session a roster in its own workspace', async () => {
    const helper: Bot = { ...BOT, id: 'bot-2', name: 'Grace Hopper' }
    const bots = {
      list: async () => [BOT, helper],
      get: async (id: string) => [BOT, helper].find((bot) => bot.id === id)
    } as unknown as BotRegistry
    const moved: string[] = []
    const port = {
      ...fakePort(),
      moveSession: async (sessionID: string, directory: string) => {
        moved.push(`${sessionID}:${directory}`)
      }
    } as unknown as OpenCodePort
    const chat = await convertSession(
      {
        bots,
        chats,
        roles: fakeRoles(),
        settings: fakeSettings(),
        port,
        chatParent: async () => root
      },
      {
        sessionID: 'ses_live',
        botID: BOT.id,
        title: 'Planning',
        participant: { kind: 'agent', id: helper.id, name: helper.name }
      }
    )

    expect(chat.sessionID).toBe('ses_live')
    expect(chat.participants.map((item) => item.handle)).toEqual(['ada-lovelace', 'grace-hopper'])
    expect(moved[0].startsWith('ses_live:')).toBe(true)
    expect(existsSync(join(chat.workspace, 'AGENTS.md'))).toBe(true)
    const brief = await readFile(join(chat.workspace, 'AGENTS.md'), 'utf8')
    expect(brief).toContain('@grace-hopper')
  })

  it('drops the new workspace when the session cannot move', async () => {
    const helper: Bot = { ...BOT, id: 'bot-2', name: 'Grace Hopper' }
    const bots = {
      list: async () => [BOT, helper],
      get: async (id: string) => [BOT, helper].find((bot) => bot.id === id)
    } as unknown as BotRegistry
    const port = {
      ...fakePort(),
      moveSession: async () => {
        throw new Error('Session is running')
      }
    } as unknown as OpenCodePort

    await expect(
      convertSession(
        {
          bots,
          chats,
          roles: fakeRoles(),
          settings: fakeSettings(),
          port,
          chatParent: async () => root
        },
        {
          sessionID: 'ses_live',
          botID: BOT.id,
          participant: { kind: 'agent', id: helper.id, name: helper.name }
        }
      )
    ).rejects.toThrow('Session is running')
    expect(await chats.list()).toEqual([])
  })

  it('turns participant names into unique delegation handles', () => {
    const taken = new Set<string>()
    expect(chatHandle('Ada Lovelace', taken)).toBe('ada-lovelace')
    expect(chatHandle('Ada Lovelace', taken)).toBe('ada-lovelace-2')
    expect(chatHandle('***', taken)).toBe('agent')
  })

  it('materialises the chat brief and the participant subagent file', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      name: 'Planning',
      participants: [
        { kind: 'agent', id: BOT.id, name: BOT.name },
        { kind: 'opencode', id: 'plan', name: 'Plan' }
      ]
    })

    expect(created.chat.sessionID).toBe(SESSION.id)
    expect(created.chat.participants.map((item) => item.handle)).toEqual(['ada-lovelace', 'plan'])
    expect(created.chat.participants[0].spendMode).toBe('free')

    const brief = await readFile(join(created.chat.workspace, 'AGENTS.md'), 'utf8')
    expect(brief).toContain('@ada-lovelace')
    expect(brief).toContain('@plan')
    expect(brief).toContain('delegate')
    expect(brief).not.toContain('## Brief')
    expect(brief).toContain('## Other sessions')
    expect(brief).toContain('another repo or session is not yours to start')

    const agent = await readFile(
      join(created.chat.workspace, '.opencode', 'agents', 'ada-lovelace.md'),
      'utf8'
    )
    expect(agent).toContain('mode: all')
    expect(agent).toContain('### Web research')
    expect(agent).toContain('model: open/small')
    expect(agent).toContain('description: Reviews changes before a merge.')
    expect(agent).toContain('steps: 6')
    expect(agent).toContain('permissions:')
    expect(agent).toContain('  - action: read')
    expect(agent).toContain('## Persona\n\nDirect and skeptical.')
  })

  it('writes a reasoning variant into the participant agent', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      participants: [
        {
          kind: 'agent',
          id: BOT.id,
          name: BOT.name,
          model: { providerID: 'opencode-go', id: 'hy4-flash', variant: 'high' }
        }
      ]
    })

    const agent = await readFile(
      join(created.chat.workspace, '.opencode', 'agents', 'ada-lovelace.md'),
      'utf8'
    )
    expect(agent).toContain(
      'model:\n  providerID: opencode-go\n  model: hy4-flash\n  variant: high'
    )
    expect(created.chat.participants[0].model).toEqual({
      providerID: 'opencode-go',
      id: 'hy4-flash',
      variant: 'high'
    })
  })

  it('writes a team brief above the roster', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      name: 'Launch crew',
      brief: 'Ship the launch page: copy, assets, and a review pass.',
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    const document = await readFile(join(created.chat.workspace, 'AGENTS.md'), 'utf8')
    expect(document).toContain('## Brief\n\nShip the launch page: copy, assets, and a review pass.')
    expect(document.indexOf('## Brief')).toBeLessThan(document.indexOf('You coordinate this chat'))
    expect(created.chat.brief).toBe('Ship the launch page: copy, assets, and a review pass.')
  })

  it('uses the paid model slot for a participant set to paid', async () => {
    const paidBot: Bot = {
      ...BOT,
      profile: { ...BOT.profile, paidModel: { providerID: 'open', id: 'large' } }
    }
    const bots = {
      list: async () => [paidBot],
      get: async () => paidBot
    } as unknown as BotRegistry
    const runner = new ChatRunner(bots, chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      participants: [{ kind: 'agent', id: paidBot.id, name: paidBot.name, spendMode: 'paid' }]
    })

    const agent = await readFile(
      join(created.chat.workspace, '.opencode', 'agents', 'ada-lovelace.md'),
      'utf8'
    )
    expect(agent).toContain('model: open/large')
    expect(created.chat.participants[0].spendMode).toBe('paid')
  })

  it('rejects an app agent that no longer exists', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    await expect(
      runner.create({ participants: [{ kind: 'agent', id: 'gone', name: 'Gone' }] })
    ).rejects.toThrow('Agent not found')
    expect(await chats.list()).toEqual([])
  })

  it('edits a running roster in place and rewrites its workspace', async () => {
    const helper: Bot = { ...BOT, id: 'bot-2', name: 'Grace Hopper' }
    const bots = {
      list: async () => [BOT, helper],
      get: async (id: string) => [BOT, helper].find((bot) => bot.id === id)
    } as unknown as BotRegistry
    const runner = new ChatRunner(bots, chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      name: 'Launch crew',
      brief: 'Ship the launch page.',
      participants: [
        { kind: 'agent', id: BOT.id, name: BOT.name },
        { kind: 'agent', id: helper.id, name: helper.name }
      ]
    })
    expect(created.chat.participants.map((item) => item.handle)).toEqual([
      'ada-lovelace',
      'grace-hopper'
    ])

    const next = await runner.updateParticipants({
      chatID: created.chat.id,
      participants: [
        { kind: 'agent', id: BOT.id, name: BOT.name },
        { kind: 'opencode', id: 'build', name: 'Build' }
      ]
    })

    expect(next.participants.map((item) => item.handle)).toEqual(['ada-lovelace', 'build'])
    expect(next.brief).toBe('Ship the launch page.')
    const document = await readFile(join(next.workspace, 'AGENTS.md'), 'utf8')
    expect(document).toContain('@ada-lovelace')
    expect(document).toContain('@build')
    expect(document).not.toContain('@grace-hopper')
    expect(document).toContain('## Brief\n\nShip the launch page.')
    await expect(
      readFile(join(next.workspace, '.opencode', 'agents', 'grace-hopper.md'))
    ).rejects.toThrow()
  })

  it('keeps the host agent in the roster', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      participants: [
        { kind: 'agent', id: BOT.id, name: BOT.name },
        { kind: 'opencode', id: 'plan', name: 'Plan' }
      ]
    })

    await expect(
      runner.updateParticipants({
        chatID: created.chat.id,
        participants: [{ kind: 'opencode', id: 'plan', name: 'Plan' }]
      })
    ).rejects.toThrow('host agent')
    const document = await readFile(join(created.chat.workspace, 'AGENTS.md'), 'utf8')
    expect(document).toContain('@ada-lovelace')
  })

  it('records the teams that seeded a chat', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      name: 'Launch crew',
      teams: [
        { id: 'team-1', name: 'Launch crew' },
        { id: 'team-2', name: 'Review crew' }
      ],
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    expect(created.chat.teams).toEqual([
      { id: 'team-1', name: 'Launch crew' },
      { id: 'team-2', name: 'Review crew' }
    ])
  })

  it('renames a chat with its session and rewrites the AGENTS.md heading', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      name: 'Old name',
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    const renamed = await chats.renameBySession(created.chat.sessionID, 'New name')
    expect(renamed?.name).toBe('New name')
    expect((await chats.list())[0].name).toBe('New name')
    const document = await readFile(join(created.chat.workspace, 'AGENTS.md'), 'utf8')
    expect(document.startsWith('# New name')).toBe(true)
  })

  it('removes the chat workspace when its session is deleted', async () => {
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const created = await runner.create({
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    await chats.removeBySession(created.chat.sessionID)
    expect(await chats.list()).toEqual([])
    await expect(readFile(join(created.chat.workspace, 'AGENTS.md'))).rejects.toThrow()
  })

  it('puts a chat workspace inside a chosen parent and keeps the parent on delete', async () => {
    const parent = join(root, 'Marketing')
    const runner = new ChatRunner(fakeBots(), chats, fakeRoles(), fakeSettings(), fakePort())
    const first = await runner.create({
      name: 'Campaign',
      workspaceParent: parent,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })
    const second = await runner.create({
      name: 'Launch',
      workspaceParent: parent,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    expect(first.chat.workspace.startsWith(parent)).toBe(true)
    expect(second.chat.workspace.startsWith(parent)).toBe(true)
    expect(first.chat.workspace).not.toBe(second.chat.workspace)

    await chats.remove(first.chat.id)
    expect(existsSync(first.chat.workspace)).toBe(false)
    expect(existsSync(second.chat.workspace)).toBe(true)
    expect(existsSync(parent)).toBe(true)
  })

  it('creates a project chat at the project root without initializing or deleting it', async () => {
    const folder = join(root, 'Site')
    await mkdir(folder)
    const project = projectAt(folder)
    const runner = new ChatRunner(
      fakeBots(),
      chats,
      fakeRoles(),
      fakeSettings(),
      fakePort(),
      undefined,
      fakeProjects(project)
    )

    const created = await runner.create({
      projectID: project.id,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    expect(created.chat.workspace).toBe(folder)
    expect(created.chat.projectID).toBe(project.id)
    const document = await readFile(join(folder, 'AGENTS.md'), 'utf8')
    expect(document).toContain('agent-platform:begin')
    expect(document).toContain('@ada-lovelace')
    expect(existsSync(join(folder, '.git'))).toBe(false)

    await chats.remove(created.chat.id)
    expect(existsSync(folder)).toBe(true)
  })

  it('scopes a project session to one team while sharing the agent pool', async () => {
    const folder = join(root, 'Pool')
    await mkdir(folder)
    const helper: Bot = { ...BOT, id: 'bot-2', name: 'Grace Hopper' }
    const bots = {
      list: async () => [BOT, helper],
      get: async (id: string) => [BOT, helper].find((bot) => bot.id === id)
    } as unknown as BotRegistry
    const project: Project = {
      ...projectAt(folder),
      teams: [
        { id: 'team-a', name: 'Launch crew' },
        { id: 'team-b', name: 'Review crew' }
      ],
      participants: []
    }
    const teamA: Team = {
      id: 'team-a',
      name: 'Launch crew',
      brief: 'Ship the page.',
      members: [{ kind: 'agent', id: BOT.id, name: BOT.name }],
      createdAt: 0,
      updatedAt: 0
    }
    const teamB: Team = {
      id: 'team-b',
      name: 'Review crew',
      brief: 'Check accessibility.',
      members: [{ kind: 'agent', id: helper.id, name: helper.name }],
      createdAt: 0,
      updatedAt: 0
    }
    const instructions: string[] = []
    const port = {
      ...fakePort(),
      setInstruction: async (_sessionID: string, key: string, value: string) => {
        instructions.push(`${key}:${value}`)
      }
    } as unknown as OpenCodePort
    const runner = new ChatRunner(
      bots,
      chats,
      fakeRoles(),
      fakeSettings(),
      port,
      undefined,
      fakeProjects(project),
      fakeTeams([teamA, teamB])
    )

    const created = await runner.create({
      projectID: project.id,
      teamID: teamA.id,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    expect(created.chat.projectTeamID).toBe(teamA.id)
    expect(created.chat.projectTeamName).toBe('Launch crew')
    expect(created.chat.participants.map((member) => member.handle)).toEqual(['ada-lovelace'])
    expect(instructions).toHaveLength(1)
    expect(instructions[0]).toContain('Launch crew')
    expect(instructions[0]).toContain('@ada-lovelace')
    expect(instructions[0]).not.toContain('@grace-hopper')

    const document = await readFile(join(folder, 'AGENTS.md'), 'utf8')
    expect(document).toContain('### Launch crew')
    expect(document).toContain('### Review crew')
    expect(document).toContain('@grace-hopper')
    expect(existsSync(join(folder, '.opencode', 'agents', 'grace-hopper.md'))).toBe(true)
  })

  it('edits a project session roster without touching the project config', async () => {
    const folder = join(root, 'Editable')
    await mkdir(folder)
    const helper: Bot = { ...BOT, id: 'bot-2', name: 'Grace Hopper' }
    const bots = {
      list: async () => [BOT, helper],
      get: async (id: string) => [BOT, helper].find((bot) => bot.id === id)
    } as unknown as BotRegistry
    const project = projectAt(folder)
    const instructions: string[] = []
    const port = {
      ...fakePort(),
      setInstruction: async (_sessionID: string, key: string, value: string) => {
        instructions.push(`${key}:${value}`)
      }
    } as unknown as OpenCodePort
    const runner = new ChatRunner(
      bots,
      chats,
      fakeRoles(),
      fakeSettings(),
      port,
      undefined,
      fakeProjects(project)
    )
    const created = await runner.create({
      projectID: project.id,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })
    const documentBefore = await readFile(join(folder, 'AGENTS.md'), 'utf8')

    const next = await runner.updateParticipants({
      chatID: created.chat.id,
      participants: [
        { kind: 'agent', id: BOT.id, name: BOT.name },
        { kind: 'agent', id: helper.id, name: helper.name }
      ]
    })

    expect(next.participants.map((item) => item.handle)).toEqual(['ada-lovelace', 'grace-hopper'])
    expect(next.customRoster).toBe(true)
    expect(await readFile(join(folder, 'AGENTS.md'), 'utf8')).toBe(documentBefore)
    expect(existsSync(join(folder, '.opencode', 'agents', 'grace-hopper.md'))).toBe(true)
    expect(instructions.at(-1)).toContain('@grace-hopper')

    const trimmed = await runner.updateParticipants({
      chatID: created.chat.id,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })
    expect(trimmed.participants.map((item) => item.handle)).toEqual(['ada-lovelace'])
    expect(instructions.at(-1)).not.toContain('@grace-hopper')
    expect(existsSync(join(folder, '.opencode', 'agents', 'grace-hopper.md'))).toBe(true)
  })

  it('keeps an edited project roster when the project syncs', async () => {
    const folder = join(root, 'Pinned')
    await mkdir(folder)
    const project = projectAt(folder)
    const port = {
      ...fakePort(),
      setInstruction: async () => undefined
    } as unknown as OpenCodePort
    const runner = new ChatRunner(
      fakeBots(),
      chats,
      fakeRoles(),
      fakeSettings(),
      port,
      undefined,
      fakeProjects(project)
    )
    const created = await runner.create({
      projectID: project.id,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })
    await runner.updateParticipants({
      chatID: created.chat.id,
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    await chats.syncProjectRosters(project.id, new Map(), [])

    const stored = (await chats.list())[0]
    expect(stored.customRoster).toBe(true)
    expect(stored.participants.map((item) => item.handle)).toEqual(['ada-lovelace'])
  })

  it('moves an existing chat to a project and keeps the old workspace', async () => {
    const folder = join(root, 'Site')
    await mkdir(folder)
    const project = projectAt(folder)
    const moved: string[] = []
    const port = {
      ...fakePort(),
      moveSession: async (sessionID: string, directory: string) => {
        moved.push(`${sessionID}:${directory}`)
      }
    } as unknown as OpenCodePort
    const runner = new ChatRunner(
      fakeBots(),
      chats,
      fakeRoles(),
      fakeSettings(),
      port,
      undefined,
      fakeProjects(project)
    )
    const created = await runner.create({
      name: 'Before',
      participants: [{ kind: 'agent', id: BOT.id, name: BOT.name }]
    })

    const chat = await runner.moveToProject({
      sessionID: created.chat.sessionID,
      projectID: project.id,
      title: 'Before'
    })

    expect(chat.workspace).toBe(folder)
    expect(chat.projectID).toBe(project.id)
    expect(moved).toEqual([`${created.chat.sessionID}:${folder}`])
    expect(existsSync(created.chat.workspace)).toBe(true)
  })

  it('hosts a team with no agent on a project agent instead of adopting an unmanaged bot', async () => {
    const folder = join(root, 'Fallback')
    await mkdir(folder)
    const project: Project = {
      ...projectAt(folder),
      agents: [BOT.id],
      teams: [{ id: 'team-a', name: 'Launch crew' }],
      participants: []
    }
    const team: Team = {
      id: 'team-a',
      name: 'Launch crew',
      brief: 'Ship the page.',
      members: [{ kind: 'opencode', id: 'plan', name: 'Plan' }],
      createdAt: 0,
      updatedAt: 0
    }
    const instructions: string[] = []
    const port = {
      ...fakePort(),
      setInstruction: async (_sessionID: string, _key: string, value: string) => {
        instructions.push(value)
      }
    } as unknown as OpenCodePort
    const runner = new ChatRunner(
      fakeBots(),
      chats,
      fakeRoles(),
      fakeSettings(),
      port,
      undefined,
      fakeProjects(project),
      fakeTeams([team])
    )

    const chat = await runner.moveToProject({
      sessionID: 'ses_plain',
      projectID: project.id,
      teamID: team.id
    })

    expect(chat.botID).toBe(BOT.id)
    expect(chat.participants.map((item) => item.id)).toEqual(['plan', BOT.id])
    // Marked custom so a later project sync cannot drop the host it falls back to.
    expect(chat.customRoster).toBe(true)
    expect(instructions.at(-1)).toContain('@bot-1')
    const document = await readFile(join(folder, 'AGENTS.md'), 'utf8')
    expect(document).toContain('@bot-1')
  })

  it('still hosts a team with an agent on that team agent', async () => {
    const folder = join(root, 'Scoped')
    await mkdir(folder)
    const helper: Bot = { ...BOT, id: 'bot-2', name: 'Grace Hopper' }
    const project: Project = {
      ...projectAt(folder),
      agents: [BOT.id],
      teams: [{ id: 'team-a', name: 'Launch crew' }],
      participants: []
    }
    const team: Team = {
      id: 'team-a',
      name: 'Launch crew',
      brief: 'Ship the page.',
      members: [{ kind: 'agent', id: helper.id, name: helper.name }],
      createdAt: 0,
      updatedAt: 0
    }
    const bots = {
      list: async () => [BOT, helper],
      get: async (id: string) => [BOT, helper].find((bot) => bot.id === id)
    } as unknown as BotRegistry
    const port = {
      ...fakePort(),
      setInstruction: async () => undefined
    } as unknown as OpenCodePort
    const runner = new ChatRunner(
      bots,
      chats,
      fakeRoles(),
      fakeSettings(),
      port,
      undefined,
      fakeProjects(project),
      fakeTeams([team])
    )

    const chat = await runner.moveToProject({
      sessionID: 'ses_plain',
      projectID: project.id,
      teamID: team.id
    })

    expect(chat.botID).toBe(helper.id)
    expect(chat.participants.map((item) => item.id)).toEqual([helper.id])
  })
})
