import { create } from 'zustand'
import { withAgentContext } from '../../../shared/agent-context'
import type { ChatTurn } from '../../../shared/types'
import type { AppState } from './app-state'
import { EMPTY_SESSION_FACETS } from './app-state'
import { useAgentSettingsStore } from './agent-settings-store'
import { applyEvent } from './event-reducer'
import { localID, messageOf } from './store-utils'
import { relayToSession } from './session-relay'
import { expandSessions, sessionAncestorIDs } from './session-ancestors'
import { useSessionTabsStore } from './session-tabs-store'
import { useChatStore } from './chat-store'
import { useProjectStore } from './project-store'
import { useReadStore } from './read-store'
import { useTeamStore } from './team-store'
import { createSettingsActions } from './settings-actions'
import { createViewActions } from './view-actions'

let started = false
let sessionRefreshTimer: ReturnType<typeof setTimeout> | null = null

/** The renderer app store; select narrow slices from it. */
export const useAppStore = create<AppState>()((set, get) => ({
  status: { status: 'starting' },
  bots: [],
  models: [],
  agents: [],
  activeBotID: null,
  selectedAgentID: null,
  sessions: [],
  activeSessionID: null,
  turns: {},
  run: {},
  approvals: {},
  sidebarView: 'sessions',
  toolPanelTab: 'explorer',
  selectedFile: null,
  quotes: {},
  moduleOverrides: {},
  settingsOpen: false,
  settingsSection: 'general',
  newSessionOpen: false,
  showOpenCodeAgents: true,
  terminalPalette: 'pastel',
  keepRunningInTray: false,
  toolboxShortcut: false,
  mcpServers: [],
  workspaceInfo: null,
  sessionQuery: '',
  sessionFacets: EMPTY_SESSION_FACETS,
  sessionSort: 'recent',
  expandedSessions: {},
  appVersion: '',
  error: null,
  notice: null,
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
        selectedAgentID: data.bots[0]?.id ?? null,
        initialised: true
      })
      useReadStore.getState().load()
      window.api.onEvent((event) => get().apply(event))
      await Promise.allSettled([
        data.bots[0] ? get().refreshSessions() : Promise.resolve(),
        get().loadSettings(),
        useAgentSettingsStore.getState().load(),
        useChatStore.getState().load(),
        useTeamStore.getState().load(),
        useProjectStore.getState().load()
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
        activeBotID: state.activeBotID ?? data.bots[0]?.id ?? null,
        selectedAgentID:
          state.selectedAgentID && data.bots.some((bot) => bot.id === state.selectedAgentID)
            ? state.selectedAgentID
            : (data.bots[0]?.id ?? null)
      }))
      await get().refreshSessions()
      await useAgentSettingsStore.getState().load()
      await useChatStore.getState().load()
      await useTeamStore.getState().load()
      await useProjectStore.getState().load()
      await get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async refreshSessions() {
    try {
      const sessions = await window.api.listSessions()
      const previous = get().activeSessionID
      const activeSessionID = useSessionTabsStore.getState().recover(sessions, previous)
      set({ sessions, activeSessionID })
      if (activeSessionID && activeSessionID !== previous) await get().selectSession(activeSessionID)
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
      sessionFacets: EMPTY_SESSION_FACETS
    })
    await get().loadApprovals()
  },

  setSelectedAgentID(botID) {
    set({ selectedAgentID: botID })
  },

  async createBot(name, instructions) {
    const trimmed = name.trim()
    if (!trimmed) return
    try {
      const bot = await window.api.createBot({ name: trimmed, instructions })
      set((state) => ({
        bots: [...state.bots, bot],
        activeBotID: bot.id,
        selectedAgentID: bot.id,
        activeSessionID: null,
        approvals: {},
        selectedFile: null,
        sessionQuery: '',
        sessionFacets: EMPTY_SESSION_FACETS,
        error: null
      }))
      await get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async updateBot(botID, patch) {
    try {
      const bot = await window.api.updateBot({ botID, ...patch })
      set((state) => ({
        bots: state.bots.map((item) => (item.id === botID ? bot : item))
      }))
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async selectSession(sessionID) {
    useReadStore.getState().markRead(sessionID)
    const session = get().sessions.find((item) => item.id === sessionID)
    const botID = session?.botID ?? get().activeBotID
    const botChanged = botID !== get().activeBotID
    const ancestors = sessionAncestorIDs(get().sessions, sessionID)
    useSessionTabsStore.getState().open(sessionID, get().sessions)
    set((state) => ({
      activeSessionID: sessionID,
      activeBotID: botID,
      settingsOpen: false,
      expandedSessions: expandSessions(state.expandedSessions, ancestors),
      ...(botChanged ? { approvals: {}, selectedFile: null } : {})
    }))
    await get().reloadTurns(sessionID)
    void get().loadApprovals()
  },

  async openSession(session) {
    useReadStore.getState().markRead(session.id)
    const botChanged = session.botID !== get().activeBotID
    const ancestors = sessionAncestorIDs(get().sessions, session.id)
    set((state) => ({
      sessions: state.sessions.some((item) => item.id === session.id)
        ? state.sessions.map((item) => (item.id === session.id ? session : item))
        : [session, ...state.sessions],
      activeSessionID: session.id,
      activeBotID: session.botID,
      sidebarView: 'sessions',
      settingsOpen: false,
      newSessionOpen: false,
      sessionQuery: '',
      sessionFacets: EMPTY_SESSION_FACETS,
      expandedSessions: expandSessions(state.expandedSessions, ancestors),
      ...(botChanged ? { approvals: {}, selectedFile: null } : {})
    }))
    useSessionTabsStore.getState().open(session.id, get().sessions)
    await get().reloadTurns(session.id)
    void get().loadApprovals()
  },

  async createSession(botID, agent, options) {
    const target = botID ?? get().activeBotID
    if (!target) return
    try {
      const session = await window.api.createSession({
        botID: target,
        agent,
        spendMode: options?.spendMode
      })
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
        sessionFacets: EMPTY_SESSION_FACETS
      }))
      void get().loadApprovals()
    } catch (error) {
      set({ error: messageOf(error) })
    }
  },

  async removeSession(sessionID) {
    try {
      await window.api.removeSession(sessionID)
      const sessions = get().sessions.filter((session) => session.id !== sessionID)
      const previous = get().activeSessionID
      const activeSessionID = useSessionTabsStore.getState().recover(sessions, previous)
      set((state) => {
        const turns = { ...state.turns }
        delete turns[sessionID]
        return { sessions, turns, activeSessionID }
      })
      await useChatStore.getState().load()
      useReadStore.getState().forget(sessionID)
      if (activeSessionID && activeSessionID !== previous)
        await get().selectSession(activeSessionID)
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
      // A reply written by a specialist is indistinguishable to the model without
      // a marker, so the next message carries who wrote it.
      const lead = get().sessions.find((item) => item.id === sessionID)?.agent
      const prior = [...(get().turns[sessionID] ?? [])]
        .reverse()
        .find((item) => item.role === 'assistant')?.agent
      const outbound =
        lead && prior && prior.toLowerCase() !== lead.toLowerCase()
          ? withAgentContext(trimmed, prior)
          : trimmed
      await window.api.prompt({ sessionID, text: outbound })
    } catch (error) {
      set((state) => ({
        error: messageOf(error),
        run: { ...state.run, [sessionID]: 'failed' }
      }))
    }
  },

  async sendToSession(sessionID, text, delivery = 'queue') {
    const origin = get().sessions.find((session) => session.id === get().activeSessionID)
    await relayToSession(
      set,
      sessionID,
      text,
      origin ? { id: origin.id, title: origin.title } : undefined,
      delivery
    )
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
        model: { providerID: model.providerID, id: model.id, variant: model.variant }
      })
      set((state) => ({
        sessions: state.sessions.map((session) =>
          session.id === sessionID ? { ...session, model: { ...model } } : session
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
      await useChatStore.getState().load()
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
        // A scheduled or project run links a new chat record; reload chats so
        // the project grouping and subtitles see the session that just started.
        void useChatStore.getState().load()
      }, 250)
      return
    }
    if (event.type === 'error') {
      set({ error: event.message })
      return
    }
    const session =
      'sessionID' in event ? get().sessions.find((item) => item.id === event.sessionID) : undefined
    const next = applyEvent(
      { turns: get().turns, run: get().run, approvals: get().approvals },
      event,
      { agent: session?.agent }
    )
    if (!next) return
    set({ turns: next.turns, run: next.run, approvals: next.approvals })
    if (event.type === 'run.status' && event.status !== 'running') {
      const sessionID = event.sessionID
      useReadStore.getState().finish(sessionID)
      if (get().activeSessionID === sessionID) useReadStore.getState().markRead(sessionID)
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

  fail(message) {
    set({ error: message })
  },

  ...createViewActions(set),
  ...createSettingsActions(set)
}))
