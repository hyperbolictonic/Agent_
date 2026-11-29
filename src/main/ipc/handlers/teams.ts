import { ipcMain } from 'electron'
import { createRoomSchema, roomIDSchema, updateRoomSchema } from '../../../shared/room-contracts'
import {
  cardRequestSchema,
  createCardSchema,
  createMissionSchema,
  createTeamSchema,
  missionIDSchema,
  teamIDSchema,
  updateCardSchema,
  updateMissionSchema,
  updateTeamSchema
} from '../../../shared/team-contracts'
import type { Services } from '../../composition'

/** Register team, mission, and card handlers. */
export function registerTeamHandlers(services: Services): void {
  ipcMain.handle('team:list', () => services.teams.list())
  ipcMain.handle('team:create', async (_event, input: unknown) => {
    const parsed = createTeamSchema.parse(input)
    return services.teams.createTeam(parsed)
  })
  ipcMain.handle('team:update', async (_event, input: unknown) => {
    const parsed = updateTeamSchema.parse(input)
    return services.teams.updateTeam(parsed)
  })
  ipcMain.handle('team:remove', async (_event, input: unknown) => {
    const { id } = teamIDSchema.parse(input)
    return services.teams.removeTeam(id)
  })

  ipcMain.handle('mission:create', async (_event, input: unknown) => {
    const parsed = createMissionSchema.parse(input)
    return services.missions.createMission(parsed)
  })
  ipcMain.handle('mission:update', async (_event, input: unknown) => {
    const parsed = updateMissionSchema.parse(input)
    return services.missions.updateMission(parsed)
  })
  ipcMain.handle('mission:remove', async (_event, input: unknown) => {
    const { id } = missionIDSchema.parse(input)
    return services.missions.removeMission(id)
  })

  ipcMain.handle('card:create', async (_event, input: unknown) => {
    const parsed = createCardSchema.parse(input)
    return services.cards.createCard(parsed)
  })
  ipcMain.handle('card:update', async (_event, input: unknown) => {
    const parsed = updateCardSchema.parse(input)
    return services.cards.updateCard(parsed)
  })
  ipcMain.handle('card:remove', async (_event, input: unknown) => {
    const parsed = cardRequestSchema.parse(input)
    return services.cards.removeCard(parsed.missionID, parsed.cardID)
  })

  ipcMain.handle('team:startCard', async (_event, input: unknown) => {
    const parsed = cardRequestSchema.parse(input)
    return services.teamRunner.start(parsed.missionID, parsed.cardID)
  })

  ipcMain.handle('report:capture', async (_event, input: unknown) => {
    const parsed = cardRequestSchema.parse(input)
    return services.reports.capture(parsed.missionID, parsed.cardID)
  })

  ipcMain.handle('room:create', async (_event, input: unknown) => {
    const parsed = createRoomSchema.parse(input)
    return services.roomRunner.create(parsed)
  })
  ipcMain.handle('room:update', async (_event, input: unknown) => {
    const parsed = updateRoomSchema.parse(input)
    return services.rooms.update(parsed)
  })
  ipcMain.handle('room:remove', async (_event, input: unknown) => {
    const { id } = roomIDSchema.parse(input)
    return services.rooms.remove(id)
  })
}
