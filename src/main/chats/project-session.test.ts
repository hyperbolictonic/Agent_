import { describe, expect, it } from 'vitest'

import type { Project } from '../../shared/project-types'
import type { Settings } from '../../shared/settings'
import type { Bot } from '../../shared/types'
import type { RoleRegistry } from '../roles/registry'
import type { TeamRegistry } from '../teams/registry'
import { resolveProjectPool } from './project-session'

const bot = (id: string, name: string): Bot =>
  ({
    id,
    name,
    icon: 'bot',
    workspace: `C:/work/${id}`,
    profile: { roleID: 'r1', skillIDs: [], description: `${name}, an agent.`, steps: [] }
  }) as unknown as Bot

const bots = [bot('bot-1', 'Builder'), bot('bot-2', 'Reviewer')]

const roles = { get: async () => null, list: async () => [] } as unknown as RoleRegistry
const teams = { list: async () => [] } as unknown as TeamRegistry
const settings = {
  roles: {},
  agentDefaults: {},
  defaultSpendMode: 'cheap',
  defaultFreeModel: 'free-model',
  defaultPaidModel: 'paid-model'
} as unknown as Settings

const project = (patch: Partial<Project>): Project =>
  ({
    id: 'p1',
    name: 'Site',
    folder: 'C:/work/site',
    brief: '',
    participants: [],
    createdAt: 0,
    updatedAt: 0,
    ...patch
  }) as Project

describe('resolveProjectPool', () => {
  /** The pool for one project shape; every case differs only in that shape. */
  const pool = (patch: Partial<Project>): ReturnType<typeof resolveProjectPool> =>
    resolveProjectPool({ project: project(patch), bots, settings, roles, teams })

  const ids = async (patch: Partial<Project>): Promise<string[]> =>
    (await pool(patch)).resolved.map((item) => item.participant.id)

  it('includes an agent attached to the project with no team', async () => {
    const { resolved } = await pool({ agents: ['bot-1'] })

    expect(resolved.map((item) => item.participant.id)).toEqual(['bot-1'])
    expect(resolved[0].participant.kind).toBe('agent')
  })

  it('keeps every agent the project lists, in order, without duplicates', async () => {
    expect(await ids({ agents: ['bot-1', 'bot-2', 'bot-1'] })).toEqual(['bot-1', 'bot-2'])
  })

  it('drops an agent that no longer exists instead of failing the project', async () => {
    expect(await ids({ agents: ['bot-1', 'deleted-bot'] })).toEqual(['bot-1'])
  })
})
