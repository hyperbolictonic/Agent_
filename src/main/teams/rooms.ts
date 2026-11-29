import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { UpdateRoomInput } from '../../shared/room-contracts'
import type { Bot } from '../../shared/types'
import type { Room, Team, TeamLibrary } from '../../shared/team-types'
import type { TeamStore } from './store'

/** Compose the AGENTS.md that gives a room its standing role. */
export function buildRoomDocument({
  room,
  team,
  lead
}: {
  room: Room
  team: Team
  lead: Bot
}): string {
  const teamRules = team.instructions.trim()
    ? `\n## Team instructions\n\n${team.instructions.trim()}\n`
    : ''

  return `# ${room.name}

You are ${lead.name}, the lead of the ${team.name} team, talking with the human in
a standing room. One lead answer at a time; the human steers.

The room workspace is \`${room.workspace}\`: keep notes and drafts here.
The team home is \`${team.home}\`: durable team context you can read.
${teamRules}
## How a room works

- Talk first. Cut a mission card only for tracked deliverables.
- Missions live in the Teams view; each has its own workspace.
- When you commit to work, say which mission and card it becomes.
- End long turns with a short summary of decisions and open questions.
`
}

/** Store rooms beside their teams, including the session that holds the talk. */
export class RoomRegistry {
  constructor(private readonly store: TeamStore) {}

  async getRoom(id: string): Promise<Room> {
    const room = (await this.store.read()).rooms.find((item) => item.id === id)
    if (!room) throw new Error('Room not found')
    return room
  }

  async create(teamID: string, name: string, botID: string): Promise<Room> {
    const id = randomUUID()
    const workspace = join(this.store.root, teamID, 'rooms', id, 'workspace')
    await mkdir(workspace, { recursive: true })

    const room: Room = {
      id,
      teamID,
      name: name.trim(),
      workspace,
      botID,
      sessionID: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    const library = await this.store.read()
    await this.store.write({ ...library, rooms: [...library.rooms, room] })
    return room
  }

  async attachSession(id: string, sessionID: string): Promise<Room> {
    return this.patch(id, { sessionID })
  }

  async update(input: UpdateRoomInput): Promise<Room> {
    return this.patch(input.id, { name: input.name.trim() })
  }

  async remove(id: string): Promise<TeamLibrary> {
    const library = await this.store.read()
    const next: TeamLibrary = {
      ...library,
      rooms: library.rooms.filter((room) => room.id !== id)
    }
    await this.store.write(next)
    return next
  }

  private async patch(id: string, changes: Partial<Room>): Promise<Room> {
    const library = await this.store.read()
    const index = library.rooms.findIndex((room) => room.id === id)
    if (index === -1) throw new Error('Room not found')

    const room: Room = { ...library.rooms[index], ...changes, updatedAt: Date.now() }
    const rooms = [...library.rooms]
    rooms[index] = room
    await this.store.write({ ...library, rooms })
    return room
  }
}
