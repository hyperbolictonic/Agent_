import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Bot, SessionSummary } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import { TeamRegistry } from './registry'
import { RoomRunner } from './room-runner'
import { buildRoomDocument, RoomRegistry } from './rooms'
import { TeamStore } from './store'

const LEAD: Bot = {
  id: 'bot-1',
  name: 'Ada',
  color: '#818cf8',
  workspace: '/tmp/ada',
  createdAt: 0
}

const SESSION: SessionSummary = {
  id: 'ses_room',
  botID: LEAD.id,
  title: 'Dev room — Planning',
  createdAt: 0,
  updatedAt: 0
}

let root: string
let teams: TeamRegistry
let rooms: RoomRegistry

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'bot-factory-rooms-'))
  const store = new TeamStore(root)
  teams = new TeamRegistry(store)
  rooms = new RoomRegistry(store)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

function fakeBots(): BotRegistry {
  return {
    get: async (id: string) => (id === LEAD.id ? LEAD : undefined)
  } as unknown as BotRegistry
}

function fakePort(): OpenCodePort {
  return {
    createSession: async (input: { directory: string; botID: string }) => ({
      ...SESSION,
      botID: input.botID
    })
  } as unknown as OpenCodePort
}

describe('rooms', () => {
  it('creates a workspace, stores the room, and links its session', async () => {
    const team = await teams.createTeam({ name: 'Dev', leaderID: LEAD.id })
    const room = await rooms.create(team.id, 'Planning', LEAD.id)
    expect(room.sessionID).toBe('')
    await expect(stat(room.workspace)).resolves.toBeTruthy()

    const linked = await rooms.attachSession(room.id, SESSION.id)
    expect(linked.sessionID).toBe(SESSION.id)

    const library = await teams.list()
    expect(library.rooms.map((item) => item.name)).toEqual(['Planning'])
  })

  it('renames and removes a room, and teams take their rooms with them', async () => {
    const team = await teams.createTeam({ name: 'Dev' })
    const room = await rooms.create(team.id, 'Planning', LEAD.id)

    const renamed = await rooms.update({ id: room.id, name: 'Roadmap' })
    expect(renamed.name).toBe('Roadmap')

    const library = await rooms.remove(room.id)
    expect(library.rooms).toEqual([])

    const second = await rooms.create(team.id, 'Standup', LEAD.id)
    const afterTeamRemoval = await teams.removeTeam(team.id)
    expect(afterTeamRemoval.rooms.find((item) => item.id === second.id)).toBeUndefined()
  })

  it('opens a room session with the lead and writes its standing brief', async () => {
    const team = await teams.createTeam({
      name: 'Dev',
      leaderID: LEAD.id,
      instructions: 'Ship small.'
    })
    const runner = new RoomRunner(teams, rooms, fakeBots(), fakePort())
    const created = await runner.create({ teamID: team.id, name: 'Planning' })

    expect(created.room.sessionID).toBe(SESSION.id)
    expect(created.room.botID).toBe(LEAD.id)
    expect(created.session.botID).toBe(LEAD.id)

    const doc = await readFile(join(created.room.workspace, 'AGENTS.md'), 'utf8')
    expect(doc).toContain('Ada')
    expect(doc).toContain('Dev team')
    expect(doc).toContain('Ship small.')
    expect(doc).toContain(team.home)
  })

  it('refuses a room when the team has no agents', async () => {
    const team = await teams.createTeam({ name: 'Empty' })
    const runner = new RoomRunner(teams, rooms, fakeBots(), fakePort())
    await expect(runner.create({ teamID: team.id, name: 'Nobody' })).rejects.toThrow(
      'Add an agent to the team'
    )
    expect((await teams.list()).rooms).toEqual([])
  })

  it('names the room, lead, and team in the brief', () => {
    const doc = buildRoomDocument({
      room: {
        id: 'room',
        teamID: 'team',
        name: 'Roadmap',
        workspace: '/tmp/roadmap',
        botID: LEAD.id,
        sessionID: SESSION.id,
        createdAt: 0,
        updatedAt: 0
      },
      team: {
        id: 'team',
        name: 'Dev',
        leaderID: LEAD.id,
        memberIDs: [LEAD.id],
        home: '/tmp/dev',
        instructions: '',
        stages: [{ id: 'done', name: 'Done' }],
        createdAt: 0,
        updatedAt: 0
      },
      lead: LEAD
    })
    expect(doc).toContain('# Roadmap')
    expect(doc).toContain('Ada')
    expect(doc).toContain('/tmp/roadmap')
    expect(doc).toContain('/tmp/dev')
  })
})
