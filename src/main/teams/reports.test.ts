import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ChatTurn } from '../../shared/types'
import { CardRegistry } from './cards'
import { MissionRegistry } from './missions'
import { TeamRegistry } from './registry'
import { lastAssistantText, ReportService, reportPath } from './reports'
import { TeamStore } from './store'

let root: string
let teams: TeamRegistry
let missions: MissionRegistry
let cards: CardRegistry

beforeEach(async () => {
  root = join(tmpdir(), `bot-factory-reports-${Date.now()}`)
  await mkdir(root, { recursive: true })
  const store = new TeamStore(root)
  teams = new TeamRegistry(store)
  missions = new MissionRegistry(store)
  cards = new CardRegistry(store)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

function turn(role: 'user' | 'assistant', text: string): ChatTurn {
  return {
    id: `${role}-${text}`,
    role,
    createdAt: 0,
    parts: [{ type: 'text', id: `${role}-part`, text, streaming: false }]
  }
}

describe('reports', () => {
  it('puts the report beside the mission workspace under .bot-factory', () => {
    const path = reportPath('/missions/m1/workspace', 'card-1')
    expect(path.endsWith(join('.bot-factory', 'reports', 'card-1.md'))).toBe(true)
  })

  it('reads the last assistant reply and ignores empty turns', () => {
    expect(lastAssistantText([])).toBeNull()
    expect(lastAssistantText([turn('user', 'hi')])).toBeNull()
    expect(
      lastAssistantText([turn('assistant', 'first'), turn('user', 'again'), turn('assistant', ' ')])
    ).toBeNull()
    expect(lastAssistantText([turn('assistant', 'first'), turn('assistant', 'second')])).toBe(
      'second'
    )
  })

  it('prefers the report file and falls back to the transcript', async () => {
    const team = await teams.createTeam({ name: 'Dev' })
    const mission = await missions.createMission({ teamID: team.id, title: 'Ship' })
    const card = (
      await cards.createCard({
        missionID: mission.id,
        title: 'Draft',
        stageID: mission.stages[0].id
      })
    ).cards[0]

    const port = {
      messages: async (): Promise<ChatTurn[]> => [turn('assistant', 'from the transcript')]
    }
    const reports = new ReportService(missions, cards, port as never)

    await expect(reports.capture(mission.id, card.id)).rejects.toThrow('No report yet')

    const withRun = await cards.setCardRun(mission.id, card.id, 'ses_1')
    expect(withRun.cards[0].runSessionID).toBe('ses_1')
    const captured = await reports.capture(mission.id, card.id)
    expect(captured.source).toBe('transcript')
    expect(captured.report).toBe('from the transcript')

    const path = reportPath(mission.workspace, card.id)
    await mkdir(join(mission.workspace, '.bot-factory', 'reports'), { recursive: true })
    await writeFile(path, '## Outcome\n\nShipped it.\n', 'utf8')
    const fromFile = await reports.capture(mission.id, card.id)
    expect(fromFile.source).toBe('file')
    expect(fromFile.report).toContain('Shipped it.')

    const linked = await cards.findCardByRun('ses_1')
    expect(linked?.card.id).toBe(card.id)
    expect(await reports.captureRun('ses_missing')).toBe(false)
    expect(await reports.captureRun('ses_1')).toBe(true)
  })
})
