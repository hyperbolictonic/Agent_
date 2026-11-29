import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopApi } from '../shared/api'
import type { AppEvent } from '../shared/events'

const api: DesktopApi = {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setModule: (input) => ipcRenderer.invoke('settings:setModule', input),
  setShowOpenCodeAgents: (input) => ipcRenderer.invoke('settings:setOpenCodeAgents', input),
  setAvatarPack: (input) => ipcRenderer.invoke('settings:setAvatarPack', input),
  setDefaultAvatarPack: (input) => ipcRenderer.invoke('settings:setDefaultAvatarPack', input),
  setDefaultAvatarBackground: (input) =>
    ipcRenderer.invoke('settings:setDefaultAvatarBackground', input),
  listRoles: () => ipcRenderer.invoke('role:list'),
  createRole: (input) => ipcRenderer.invoke('role:create', input),
  updateRole: (input) => ipcRenderer.invoke('role:update', input),
  removeRole: (id) => ipcRenderer.invoke('role:remove', { id }),
  listTeams: () => ipcRenderer.invoke('team:list'),
  createTeam: (input) => ipcRenderer.invoke('team:create', input),
  updateTeam: (input) => ipcRenderer.invoke('team:update', input),
  removeTeam: (id) => ipcRenderer.invoke('team:remove', { id }),
  createMission: (input) => ipcRenderer.invoke('mission:create', input),
  updateMission: (input) => ipcRenderer.invoke('mission:update', input),
  removeMission: (id) => ipcRenderer.invoke('mission:remove', { id }),
  createCard: (input) => ipcRenderer.invoke('card:create', input),
  updateCard: (input) => ipcRenderer.invoke('card:update', input),
  removeCard: (input) => ipcRenderer.invoke('card:remove', input),
  startCard: (input) => ipcRenderer.invoke('team:startCard', input),
  captureReport: (input) => ipcRenderer.invoke('report:capture', input),
  createRoom: (input) => ipcRenderer.invoke('room:create', input),
  updateRoom: (input) => ipcRenderer.invoke('room:update', input),
  removeRoom: (id) => ipcRenderer.invoke('room:remove', { id }),
  createBot: (input) => ipcRenderer.invoke('bot:create', input),
  updateBot: (input) => ipcRenderer.invoke('bot:update', input),
  listSessions: () => ipcRenderer.invoke('session:list'),
  createSession: (input) => ipcRenderer.invoke('session:create', input),
  messages: (sessionID) => ipcRenderer.invoke('session:messages', { sessionID }),
  prompt: (input) => ipcRenderer.invoke('session:prompt', input),
  interrupt: (sessionID) => ipcRenderer.invoke('session:interrupt', { sessionID }),
  setModel: (input) => ipcRenderer.invoke('session:setModel', input),
  setAgent: (input) => ipcRenderer.invoke('session:setAgent', input),
  renameSession: (input) => ipcRenderer.invoke('session:rename', input),
  removeSession: (sessionID) => ipcRenderer.invoke('session:remove', { sessionID }),
  listPermissions: (botID) => ipcRenderer.invoke('permission:list', { botID }),
  replyPermission: (input) => ipcRenderer.invoke('permission:reply', input),
  listFiles: (input) => ipcRenderer.invoke('workspace:list', input),
  onEvent: (listener) => {
    const handler = (_event: unknown, event: AppEvent): void => listener(event)
    ipcRenderer.on('app:event', handler)
    return () => {
      ipcRenderer.removeListener('app:event', handler)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
