import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { CreateRoomInput } from '../../shared/room-contracts'
import type { Bot } from '../../shared/types'
import type { CreatedRoom, Team } from '../../shared/team-types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import type { TeamRegistry } from './registry'
import { buildRoomDocument, type RoomRegistry } from './rooms'

/** Open a room: pick the lead, prepare the space, and start its session. */
export class RoomRunner {
  constructor(
    private readonly teams: TeamRegistry,
    private readonly rooms: RoomRegistry,
    private readonly bots: BotRegistry,
    private readonly port: OpenCodePort
  ) {}

  async create(input: CreateRoomInput): Promise<CreatedRoom> {
    const team = await this.teams.getTeam(input.teamID)
    const lead = await this.resolveLead(team)
    if (!lead) throw new Error('Add an agent to the team before opening a room')

    const room = await this.rooms.create(team.id, input.name, lead.id)
    try {
      await writeFile(join(room.workspace, 'AGENTS.md'), buildRoomDocument({ room, team, lead }))
      const session = await this.port.createSession({
        botID: lead.id,
        directory: room.workspace,
        title: `${team.name} room — ${room.name}`,
        model: lead.model
      })
      const linked = await this.rooms.attachSession(room.id, session.id)
      return { room: linked, session }
    } catch (error) {
      await this.rooms.remove(room.id)
      throw error
    }
  }

  /** The team leader answers; failing that, the first member who still exists. */
  private async resolveLead(team: Team): Promise<Bot | undefined> {
    if (team.leaderID) return this.bots.get(team.leaderID)
    for (const id of team.memberIDs) {
      const bot = await this.bots.get(id)
      if (bot) return bot
    }
    return undefined
  }
}
