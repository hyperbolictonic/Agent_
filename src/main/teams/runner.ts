import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { StartCardResult } from '../../shared/team-types'
import { isCardBlocked } from '../../shared/team-workflow'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import type { CardRegistry } from './cards'
import type { MissionRegistry } from './missions'
import { buildCardPrompt } from './prompt'
import type { TeamRegistry } from './registry'
import { reportPath } from './reports'

/** Resolve a card to an agent, a workspace, and an OpenCode session. */
export class TeamRunner {
  constructor(
    private readonly teams: TeamRegistry,
    private readonly missions: MissionRegistry,
    private readonly cards: CardRegistry,
    private readonly bots: BotRegistry,
    private readonly port: OpenCodePort
  ) {}

  async start(missionID: string, cardID: string): Promise<StartCardResult> {
    const mission = await this.missions.getMission(missionID)
    const card = mission.cards.find((item) => item.id === cardID)
    if (!card) throw new Error('Card not found')
    if (isCardBlocked(card, mission)) throw new Error('This card is blocked by another card')

    const bot = card.assigneeID ? await this.bots.get(card.assigneeID) : undefined
    if (!bot) throw new Error('Assign this card to an agent before starting')

    const team = await this.teams.getTeam(mission.teamID)
    await mkdir(mission.workspace, { recursive: true })

    const reportFile = reportPath(mission.workspace, card.id)
    await mkdir(dirname(reportFile), { recursive: true })

    const session = await this.port.createSession({
      botID: bot.id,
      directory: mission.workspace,
      title: `${mission.title} — ${card.title}`,
      model: bot.model
    })
    await this.port.prompt(session.id, buildCardPrompt({ bot, team, mission, card, reportFile }))

    const updated = await this.cards.setCardRun(mission.id, card.id, session.id)
    const updatedCard = updated.cards.find((item) => item.id === card.id)
    if (!updatedCard) throw new Error('Card not found after the run started')
    return { mission: updated, card: updatedCard, session }
  }
}
