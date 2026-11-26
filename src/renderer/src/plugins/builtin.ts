import {
  ActivityIcon,
  FolderTreeIcon,
  GlobeIcon,
  ImageIcon,
  MessageSquareIcon,
  PuzzleIcon,
  TerminalIcon,
  UsersIcon
} from 'lucide-react'
import { ActivityList } from '@/components/activity'
import { ExplorerView } from '@/components/explorer'
import { ModulesView } from '@/components/modules'
import { AgentsView } from '@/components/shell/agents-view'
import { SessionsView } from '@/components/shell/sessions-view'
import { BrowserPane, PreviewPane, TerminalPane } from '@/components/tools'
import type { PluginDefinition } from './types'

/** The modules compiled into this build, in nav order. */
export const corePlugin: PluginDefinition = {
  id: 'core',
  apiVersion: 1,
  modules: [
    {
      id: 'sessions',
      version: '0.1.0',
      icon: MessageSquareIcon,
      nameKey: 'module.sessions.name',
      summaryKey: 'module.sessions.summary',
      detailKey: 'module.sessions.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'sessions', order: 10, component: SessionsView }] }
    },
    {
      id: 'explorer',
      version: '0.1.0',
      icon: FolderTreeIcon,
      nameKey: 'module.explorer.name',
      summaryKey: 'module.explorer.summary',
      detailKey: 'module.explorer.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'explorer', order: 20, component: ExplorerView }] }
    },
    {
      id: 'activity',
      version: '0.1.0',
      icon: ActivityIcon,
      nameKey: 'module.activity.name',
      summaryKey: 'module.activity.summary',
      detailKey: 'module.activity.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'activity', order: 30, component: ActivityList }] }
    },
    {
      id: 'agents',
      version: '0.1.0',
      icon: UsersIcon,
      nameKey: 'module.agents.name',
      summaryKey: 'module.agents.summary',
      detailKey: 'module.agents.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'agents', order: 40, component: AgentsView }] }
    },
    {
      id: 'modules',
      version: '0.1.0',
      icon: PuzzleIcon,
      nameKey: 'module.modules.name',
      summaryKey: 'module.modules.summary',
      detailKey: 'module.modules.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'modules', order: 50, component: ModulesView }] }
    },
    {
      id: 'terminal',
      version: '0.1.0',
      icon: TerminalIcon,
      nameKey: 'module.terminal.name',
      summaryKey: 'module.terminal.summary',
      detailKey: 'module.terminal.detail',
      defaultEnabled: true,
      contributes: { toolPanels: [{ id: 'terminal', order: 10, component: TerminalPane }] }
    },
    {
      id: 'preview',
      version: '0.1.0',
      icon: ImageIcon,
      nameKey: 'module.preview.name',
      summaryKey: 'module.preview.summary',
      detailKey: 'module.preview.detail',
      defaultEnabled: true,
      contributes: { toolPanels: [{ id: 'preview', order: 20, component: PreviewPane }] }
    },
    {
      id: 'browser',
      version: '0.1.0',
      icon: GlobeIcon,
      nameKey: 'module.browser.name',
      summaryKey: 'module.browser.summary',
      detailKey: 'module.browser.detail',
      defaultEnabled: true,
      contributes: { toolPanels: [{ id: 'browser', order: 30, component: BrowserPane }] }
    }
  ]
}
