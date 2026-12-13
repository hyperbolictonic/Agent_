import { useAppStore } from '@/stores/app-store'
import { useLinkStore } from '@/stores/link-store'
import { useProjectStore } from '@/stores/project-store'
import type { RelayOrigin } from '@/stores/session-relay'
import type { ComposerCommand } from './commands'
import { runComposerCommand } from './composer-commands'
import type { SessionCandidate } from './session-candidates'
import { handoffFromComposer } from './session-handoff'

/** Wire the composer's slash commands to the app stores. */
export function useComposerCommands(
  targets: SessionCandidate[],
  origin?: RelayOrigin
): (name: ComposerCommand, args: string) => void {
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const bots = useAppStore((state) => state.bots)
  const activeBotID = useAppStore((state) => state.activeBotID)
  const interrupt = useAppStore((state) => state.interrupt)
  const send = useAppStore((state) => state.send)
  const renameSession = useAppStore((state) => state.renameSession)
  const setNewSessionOpen = useAppStore((state) => state.setNewSessionOpen)
  const fail = useAppStore((state) => state.fail)
  const projects = useProjectStore((state) => state.projects)
  const links = useLinkStore((state) => state.links)
  const link = useLinkStore((state) => state.link)
  const fork = useLinkStore((state) => state.fork)

  return (name, args) => {
    if (name === 'handoff') {
      void handoffFromComposer({
        args,
        projects,
        bots,
        activeBotID,
        links,
        ownerID: activeSessionID,
        origin,
        link,
        fail
      })
      return
    }
    runComposerCommand(name, args, {
      activeSessionID,
      targets,
      interrupt: () => void interrupt(),
      openNewSession: () => setNewSessionOpen(true),
      rename: (sessionID, title) => void renameSession(sessionID, title),
      send: (text) => void send(text),
      link,
      forkLinked: () =>
        void fork(activeSessionID ?? '').then(() => useAppStore.getState().refreshSessions())
    })
  }
}
