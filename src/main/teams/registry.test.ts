import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CardRegistry } from './cards'
import { MissionRegistry } from './missions'
import { TeamRegistry } from './registry'
import { TeamStore } from './store'

let root: string
let teams: TeamRegistry
let missions: MissionRegistry
let cards: CardRegistry

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'bot-factory-teams-'))
  const store = new TeamStore(root)
  teams = new TeamRegistry(store)
  missions = new MissionRegistry(store)
  cards = new CardRegistry(store)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('teams', () => {
  it('creates a team home, defaults stages, and includes the leader', async () => {
    const team = await teams.createTeam({
      name: 'Dev',
      leaderID: 'bot-1',
      memberIDs: ['bot-2']
    })

    expect(team.memberIDs).toEqual(['bot-2', 'bot-1'])
    expect(team.stages.map((stage) => stage.name)).toEqual([
      'Brief',
      'In progress',
      'Review',
      'Done'
    ])
    await expect(stat(team.home)).resolves.toBeTruthy()
  })

  it('snapshots the team workflow into a mission and creates its workspace', async () => {
    const team = await teams.createTeam({ name: 'Marketing' })
    const mission = await missions.createMission({
      teamID: team.id,
      title: 'Launch',
      goal: 'Ship the campaign'
    })

    expect(mission.stages).toEqual(team.stages)
    expect(mission.stages).not.toBe(team.stages)
    await expect(stat(mission.workspace)).resolves.toBeTruthy()
  })

  it('rejects dependency cycles and clears removed dependencies', async () => {
    const team = await teams.createTeam({ name: 'Product' })
    const mission = await missions.createMission({ teamID: team.id, title: 'MVP' })
    const first = await cards.createCard({
      missionID: mission.id,
      title: 'A',
      stageID: mission.stages[0].id
    })
    const second = await cards.createCard({
      missionID: mission.id,
      title: 'B',
      stageID: mission.stages[0].id,
      blockedBy: [first.cards[0].id]
    })

    await expect(
      cards.updateCard({
        missionID: mission.id,
        cardID: first.cards[0].id,
        blockedBy: [second.cards[1].id]
      })
    ).rejects.toThrow('Dependency cycle')

    const cleaned = await cards.removeCard(mission.id, first.cards[0].id)
    expect(cleaned.cards.find((card) => card.id === second.cards[1].id)?.blockedBy).toEqual([])
  })
})
