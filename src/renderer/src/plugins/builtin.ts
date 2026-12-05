import {
  ActivityIcon,
  CalendarClockIcon,
  FolderIcon,
  FolderTreeIcon,
  GlobeIcon,
  MessageSquareIcon,
  PlugIcon,
  TerminalIcon,
  UsersIcon,
  WrenchIcon
} from 'lucide-react'
import { ActivityList } from '@/components/activity'
import { ExplorerView } from '@/components/explorer'
import { ProjectsView } from '@/components/projects'
import { SchedulesView } from '@/components/schedules'
import { AgentsView } from '@/components/shell/agents-view'
import { SessionsView } from '@/components/shell/sessions-view'
import { BrowserPane, McpPane, TerminalPane } from '@/components/tools'
import { ToolboxView } from '@/components/toolbox'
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
      id: 'projects',
      version: '0.1.0',
      icon: FolderIcon,
      nameKey: 'module.projects.name',
      summaryKey: 'module.projects.summary',
      detailKey: 'module.projects.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'projects', order: 15, component: ProjectsView }] }
    },
    {
      id: 'schedules',
      version: '0.1.0',
      icon: CalendarClockIcon,
      nameKey: 'module.schedules.name',
      summaryKey: 'module.schedules.summary',
      detailKey: 'module.schedules.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'schedules', order: 20, component: SchedulesView }] }
    },
    {
      id: 'toolbox',
      version: '0.1.0',
      icon: WrenchIcon,
      nameKey: 'module.toolbox.name',
      summaryKey: 'module.toolbox.summary',
      detailKey: 'module.toolbox.detail',
      required: true,
      defaultEnabled: true,
      contributes: { views: [{ id: 'toolbox', order: 25, component: ToolboxView }] }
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
      contributes: { toolPanels: [{ id: 'explorer', order: 5, component: ExplorerView }] }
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
      contributes: { toolPanels: [{ id: 'activity', order: 7, component: ActivityList }] }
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
      contributes: {
        views: [{ id: 'agents', order: 40, component: AgentsView }],
        agentPresets: [
          {
            id: 'planner',
            nameKey: 'preset.planner.name',
            summaryKey: 'preset.planner.summary',
            instructions:
              'Plan before acting. Inspect the workspace, state your assumptions, and propose the steps before making changes. Keep the plan short and update it when the goal shifts.'
          },
          {
            id: 'reviewer',
            nameKey: 'preset.reviewer.name',
            summaryKey: 'preset.reviewer.summary',
            instructions:
              'Review code for correctness, security, regressions, and missing tests. Do not edit files unless asked. Rank findings by impact and cite file:line.'
          },
          {
            id: 'writer',
            nameKey: 'preset.writer.name',
            summaryKey: 'preset.writer.summary',
            instructions:
              "Write and edit prose in Markdown. Match the user's tone, keep one source of truth, and cut filler. Ask before restructuring existing documents."
          }
        ]
      }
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
      id: 'mcp',
      version: '0.1.0',
      icon: PlugIcon,
      nameKey: 'module.mcp.name',
      summaryKey: 'module.mcp.summary',
      detailKey: 'module.mcp.detail',
      defaultEnabled: true,
      contributes: { toolPanels: [{ id: 'mcp', order: 20, component: McpPane }] }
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
