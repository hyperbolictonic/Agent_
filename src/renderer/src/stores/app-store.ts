import { create } from 'zustand'
import type { AppEvent } from '../../../shared/events'
import type {
  AgentOption,
  ApprovalPart,
  Bot,
  ChatTurn,
  ModelOption,
  ServerStatus,
  SessionSummary
} from '../../../shared/types'
import { applyEvent, type RunState } from './event-reducer'
import { localID, messageOf } from './store-utils'

interface AppState {
  status: ServerStatus
  bots: Bot[]
  models: ModelOption[]
  agents: AgentOption[]
  activeBotID: string | null
  sessions: SessionSummary[]
  activeSessionID: string | null
  turns: Record<string, ChatTurn[]>
  run: Record<string, RunState>
  approvals: Record<string, ApprovalPart>
  sidebarView: string
  toolPanelTab: string
  selectedFile: string | null
  moduleOverrides: Record<string, boolean>
  settingsOpen: boolean
  newSessionOpen: boolean
  showOpenCodeAgents: boolean
  sessionQuery: string
  sessionAgentFilter: string | null
  appVersion: string
  error: string | null
  initialised: boolean

  init(): Promise<void>
  refresh(): Promise<void>
  refreshSessions(): Promise<void>
  selectBot(botID: string): Promise<void>
  createBot(name: string, instructions?: string): Promise<void>
  selectSession(sessionID: string): Promise<void>
  createSession(botID?: string, agent?: string): Promise<void>
  removeSession(sessionID: string): Promise<void>
  send(text: string): Promise<void>
  interrupt(): Promise<void>
  setModel(model: ModelOption): Promise<void>
  setAgent(agent: string): Promise<void>
  renameSession(sessionID: string, title: string): Promise<void>
  loadApprovals(): Promise<void>
  reloadTurns(sessionID: string): Promise<void>
  resolveApproval(id: string, decision: 'once' | 'always' | 'reject'): Promise<void>
  setSidebarView(view: string): void
  setToolPanelTab(tab: string): void
  selectFile(path: string | null): void
  setSettingsOpen(open: boolean): void
  setNewSessionOpen(open: boolean): void
  setShowOpenCodeAgents(enabled: boolean): Promise<void>
  setSessionQuery(query: string): void
  setSessionAgentFilter(agentFilter: string | null): void
  loadSettings(): Promise<void>
  setModuleEnabled(id: string, enabled: boolean): Promise<void>
  apply(event: AppEvent): void
  clearError(): void
}

let started = false
let sessionRefreshTimer: ReturnType<typeof setTimeout> | null = null

/** The renderer app store; select narrow slices from it. */
export const useAppStore = create<AppState>()((set, get) => ({
  status: { status: 'starting' },
  bots: [],
  models: [],
  agents: [],
  activeBotID: null,
  sessions: [],
  activeSessionID: null,
  turns: {},
  run: {},
  approvals: {},
  sidebarView: 'sessions',
  toolPanelTab: 'terminal',
  selectedFile: null,
  moduleOverrides: {},
  settingsOpen: false,
  newSessionOpen: false,
  showOpenCodeAgents: true,
  sessionQuery: '',
  sessionAgentFilter: null,
  appVersion: '',
  error: null,
  initialised: false,

  async init() {
    if (started) return
    started = true
    try {
      const data = await window.api.bootstrap()
      set({
        status: data.status,
        appVersion: data.version,
        bots: data.bots,
        models: data.models,
        agents: data.agents,
        activeBotID: data.bots[0]?.id ?? null,
        initialised: true
      })
      window.api.onEvent((event) => get().apply(event))
      await Promise.allSettled([
        data.bots[0] ? get().refreshSessions() : Promise.resolve(),
        get().loadSettings()
      ])
      await get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error), initialised: true })
    }
  },

  async refresh() {
    try {
      const data = await window.api.bootstrap()
      set((state) => ({
        status: data.status,
        appVersion: data.version,
        bots: data.bots,
        models: data.models,
        agents: data.agents,
        activeBotID: state.activeBotID ?? data.bots[0]?.id ?? null
      }))
      await get().refreshSessions()
      await get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async refreshSessions() {
    try {
      const sessions = await window.api.listSessions()
      set((state) => ({
        sessions,
        activeSessionID: sessions.some((session) => session.id === state.activeSessionID)
          ? state.activeSessionID
          : null
      }))
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async selectBot(botID) {
    set({
      activeBotID: botID,
      activeSessionID: null,
      approvals: {},
      selectedFile: null,
      sidebarView: 'sessions',
      settingsOpen: false,
      sessionQuery: '',
      sessionAgentFilter: null
    })
    await get().loadApprovals()
  },

  async createBot(name, instructions) {
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      const bot = await window.api.createBot({ name: trimmed, instructions })
      set((state) => ({
        bots: [...state.bots, bot],
        activeBotID: bot.id,
        activeSessionID: null,
        approvals: {},
        selectedFile: null,
        sidebarView: 'sessions',
        settingsOpen: false,
        sessionQuery: '',
        sessionAgentFilter: null,
        error: null
      }))
      await get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async selectSession(sessionID) {
    const session = get().sessions.find((item) => item.id === sessionID)
    const botID = session?.botID ?? get().activeBotID
    const botChanged = botID !== get().activeBotID
    set({
      activeSessionID: sessionID,
      activeBotID: botID,
      settingsOpen: false,
      ...(botChanged ? { approvals: {}, selectedFile: null } : {})
    })
    await get().reloadTurns(sessionID)
    void get().loadApprovals()
  },

  async createSession(botID, agent) {
    const target = botID ?? get().activeBotID
    if (!target) return
    try {
      const session = await window.api.createSession({ botID: target, agent })
      set((state) => ({
        sessions: [session, ...state.sessions],
        activeBotID: target,
        activeSessionID: session.id,
        turns: { ...state.turns, [session.id]: [] },
        approvals: {},
        selectedFile: null,
        settingsOpen: false,
        newSessionOpen: false,
        sessionQuery: '',
        sessionAgentFilter: null
      }))
      void get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async removeSession(sessionID) {
    try {
      await window.api.removeSession(sessionID)
      set((state) => {
        const sessions = state.sessions.filter((session) => session.id !== sessionID)
        const turns = { ...state.turns }
        delete turns[sessionID]
        return {
          sessions,
          turns,
          activeSessionID: state.activeSessionID === sessionID ? null : state.activeSessionID
        }
      })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async send(text) {
    const sessionID = get().activeSessionID
    const trimmed = text.trim()
    if (!sessionID || !trimmed) return
    const id = localID()
    const turn: ChatTurn = {
      id,
      role: 'user',
      createdAt: Date.now(),
      parts: [{ type: 'text', id: `${id}:text`, text: trimmed, streaming: false }]
    }
    set((state) => ({
      turns: { ...state.turns, [sessionID]: [...(state.turns[sessionID] ?? []), turn] },
      run: { ...state.run, [sessionID]: 'running' },
      error: null
    }))
    try {
      await window.api.prompt({ sessionID, text: trimmed })
    } catch (error) {
      set((state) => ({
        error: messageOf(error),
        run: { ...state.run, [sessionID]: 'failed' }
      }))
    }
  },

  async interrupt() {
    const sessionID = get().activeSessionID
    if (!sessionID) return
    const pending = Object.values(get().approvals).filter(
      (approval) => approval.sessionID === sessionID
    )
    if (pending.length > 0) {
      await Promise.allSettled(
        pending.map((approval) =>
          window.api.replyPermission({
            sessionID,
            requestID: approval.id,
            decision: 'reject'
          })
        )
      )
      set((state) => {
        const approvals = { ...state.approvals }
        for (const approval of pending) delete approvals[approval.id]
        return { approvals }
      })
    }
    try {
      await window.api.interrupt(sessionID)
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setModel(model) {
    const sessionID = get().activeSessionID
    if (!sessionID) return
    try {
      await window.api.setModel({
        sessionID,
        model: { providerID: model.providerID, id: model.id }
      })
      set((state) => ({
        sessions: state.sessions.map((session) =>
          session.id === sessionID
            ? { ...session, model: { providerID: model.providerID, id: model.id } }
            : session
        )
      }))
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setAgent(agent) {
    const sessionID = get().activeSessionID
    if (!sessionID) return
    try {
      await window.api.setAgent({ sessionID, agent })
      set((state) => ({
        sessions: state.sessions.map((session) =>
          session.id === sessionID ? { ...session, agent } : session
        )
      }))
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async renameSession(sessionID, title) {
    const trimmed = title.trim()
    if (!trimmed) return
    try {
      await window.api.renameSession({ sessionID, title: trimmed })
      set((state) => ({
        sessions: state.sessions.map((session) =>
          session.id === sessionID ? { ...session, title: trimmed } : session
        )
      }))
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async loadApprovals() {
    const botID = get().activeBotID
    if (!botID || get().status.status !== 'connected') return
    try {
      const pending = await window.api.listPermissions(botID)
      set((state) => {
        const approvals = { ...state.approvals }
        for (const approval of pending) approvals[approval.id] = approval
        return { approvals }
      })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async reloadTurns(sessionID) {
    try {
      const turns = await window.api.messages(sessionID)
      set((state) => ({ turns: { ...state.turns, [sessionID]: turns } }))
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async resolveApproval(id, decision) {
    const approval = get().approvals[id]
    if (!approval) return
    try {
      await window.api.replyPermission({
        sessionID: approval.sessionID,
        requestID: id,
        decision
      })
      set((state) => {
        const approvals = { ...state.approvals }
        delete approvals[id]
        return { approvals }
      })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  apply(event) {
    if (event.type === 'server.status') {
      set({ status: event.status })
      if (event.status.status === 'connected' && get().models.length === 0) {
        void get().refresh()
      }
      return
    }
    if (event.type === 'sessions.changed') {
      if (sessionRefreshTimer) clearTimeout(sessionRefreshTimer)
      sessionRefreshTimer = setTimeout(() => {
        void get().refreshSessions()
      }, 250)
      return
    }
    if (event.type === 'error') {
      set({ error: event.message })
      return
    }
    const next = applyEvent(
      { turns: get().turns, run: get().run, approvals: get().approvals },
      event
    )
    if (!next) return
    set({ turns: next.turns, run: next.run, approvals: next.approvals })
    if (event.type === 'run.status' && event.status !== 'running') {
      const sessionID = event.sessionID
      set((state) => {
        const approvals = { ...state.approvals }
        for (const [id, approval] of Object.entries(approvals)) {
          if (approval.sessionID === sessionID) delete approvals[id]
        }
        return { approvals }
      })
      // Tool content is persisted slightly after the execution event; re-hydrate
      // once the write has settled so completed tools keep their output.
      setTimeout(() => {
        void get().reloadTurns(sessionID)
      }, 500)
    }
  },

  clearError() {
    set({ error: null })
  },

  setSidebarView(view) {
    set({ sidebarView: view, settingsOpen: false })
  },

  setToolPanelTab(tab) {
    set({ toolPanelTab: tab })
  },

  setSettingsOpen(open) {
    set({ settingsOpen: open })
  },

  setNewSessionOpen(open) {
    set({ newSessionOpen: open })
  },

  setSessionQuery(query) {
    set({ sessionQuery: query })
  },

  setSessionAgentFilter(agentFilter) {
    set({ sessionAgentFilter: agentFilter })
  },

  selectFile(path) {
    set({ selectedFile: path })
  },

  async loadSettings() {
    try {
      const settings = await window.api.getSettings()
      set({ moduleOverrides: settings.modules, showOpenCodeAgents: settings.showOpenCodeAgents })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setShowOpenCodeAgents(enabled) {
    try {
      const settings = await window.api.setShowOpenCodeAgents({ enabled })
      set({ showOpenCodeAgents: settings.showOpenCodeAgents })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async setModuleEnabled(id, enabled) {
    try {
      const settings = await window.api.setModule({ id, enabled })
      set({ moduleOverrides: settings.modules })
    } catch (error) {
      set({ error: messageOf(error) })
    }
  }
}))
