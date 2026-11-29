import type { AppEvent } from './events'
import type { CreateRoleInput, UpdateRoleInput } from './role-contracts'
import type { CreateRoomInput, UpdateRoomInput } from './room-contracts'
import type {
  CreateCardInput,
  CreateMissionInput,
  CreateTeamInput,
  UpdateCardInput,
  UpdateMissionInput,
  UpdateTeamInput
} from './team-contracts'
import type {
  CapturedReport,
  CreatedRoom,
  Mission,
  Room,
  StartCardResult,
  Team,
  TeamLibrary
} from './team-types'
import type { Settings } from './settings'
import type {
  AgentIconRef,
  AgentRole,
  ApprovalPart,
  Bootstrap,
  Bot,
  ChatTurn,
  FileEntry,
  ModelRef,
  SessionSummary
} from './types'

/** The narrow IPC surface exposed to the renderer as window.api. */
export interface DesktopApi {
  bootstrap(): Promise<Bootstrap>
  getSettings(): Promise<Settings>
  setModule(input: { id: string; enabled: boolean }): Promise<Settings>
  setShowOpenCodeAgents(input: { enabled: boolean }): Promise<Settings>
  setAvatarPack(input: { id: string; enabled: boolean }): Promise<Settings>
  setDefaultAvatarPack(input: { id: string }): Promise<Settings>
  setDefaultAvatarBackground(input: { color: string | null }): Promise<Settings>
  listRoles(): Promise<AgentRole[]>
  createRole(input: CreateRoleInput): Promise<AgentRole>
  updateRole(input: UpdateRoleInput): Promise<AgentRole>
  removeRole(id: string): Promise<AgentRole[]>
  listTeams(): Promise<TeamLibrary>
  createTeam(input: CreateTeamInput): Promise<Team>
  updateTeam(input: UpdateTeamInput): Promise<Team>
  removeTeam(id: string): Promise<TeamLibrary>
  createMission(input: CreateMissionInput): Promise<Mission>
  updateMission(input: UpdateMissionInput): Promise<Mission>
  removeMission(id: string): Promise<TeamLibrary>
  createCard(input: CreateCardInput): Promise<Mission>
  updateCard(input: UpdateCardInput): Promise<Mission>
  removeCard(input: { missionID: string; cardID: string }): Promise<Mission>
  startCard(input: { missionID: string; cardID: string }): Promise<StartCardResult>
  captureReport(input: { missionID: string; cardID: string }): Promise<CapturedReport>
  createRoom(input: CreateRoomInput): Promise<CreatedRoom>
  updateRoom(input: UpdateRoomInput): Promise<Room>
  removeRoom(id: string): Promise<TeamLibrary>
  createBot(input: { name: string; instructions?: string }): Promise<Bot>
  updateBot(input: {
    botID: string
    color?: string
    avatar?: AgentIconRef | null
    avatarBackground?: string | null
  }): Promise<Bot>
  listSessions(): Promise<SessionSummary[]>
  createSession(input: { botID: string; title?: string; agent?: string }): Promise<SessionSummary>
  messages(sessionID: string): Promise<ChatTurn[]>
  prompt(input: { sessionID: string; text: string }): Promise<void>
  interrupt(sessionID: string): Promise<void>
  setModel(input: { sessionID: string; model: ModelRef }): Promise<void>
  setAgent(input: { sessionID: string; agent: string }): Promise<void>
  renameSession(input: { sessionID: string; title: string }): Promise<void>
  removeSession(sessionID: string): Promise<void>
  listPermissions(botID: string): Promise<ApprovalPart[]>
  replyPermission(input: {
    sessionID: string
    requestID: string
    decision: 'once' | 'always' | 'reject'
  }): Promise<void>
  listFiles(input: { botID: string; path?: string }): Promise<FileEntry[]>
  onEvent(listener: (event: AppEvent) => void): () => void
}
