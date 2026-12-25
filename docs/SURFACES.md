# Surfaces

<!-- generated: node scripts/anti-slop/check-surfaces.mjs --write -->

One row per user-facing entry point. A capability owns exactly one surface.

| Capability | Surface | What it does |
|---|---|---|
| `agent.avatar` | `AgentAvatarDialog` | Choose an agent icon style, role, and background. |
| `agent.create` | `CreateAgentDialog` | Create a new agent with its own workspace. |
| `chat.image-lightbox` | `ImageLightbox` | View images from a transcript gallery at full size. |
| `conversation.start` | `NewSessionDialog` | Choose one or many agents; one of yours hosts, extras make it a chat. |
| `dialog.schedule` | `ScheduleDialog` | Create or edit a recurring agent or tool schedule. |
| `mcp.create` | `McpCreateDialog` | Add an MCP server. |
| `mcp.google.setup` | `GoogleWorkspaceMcpDialog` | Set up Google Workspace MCP servers. |
| `mcp.signin` | `McpSignInDialog` | Complete an MCP server's OAuth sign-in. |
| `module.details` | `ModuleDialog` | Show one module summary and its toggle. |
| `panel.browser` | `BrowserPane` | In-app browser tool panel. |
| `panel.explorer` | `ExplorerView` | Browse the active agent or chat workspace files. |
| `panel.mcp` | `McpPane` | List the workspace's MCP servers and their status. |
| `panel.terminal` | `TerminalPane` | Terminal tool panel for the active agent. |
| `project.create` | `ProjectCreateDialog` | Choose a folder and name for a new project. |
| `project.delete` | `ProjectDeleteDialog` | Delete a project and choose what happens to its sessions and schedules. |
| `role.create` | `RoleCreateDialog` | Name a new role before editing it. |
| `schedule.log` | `ScheduleLogDialog` | Read a schedule's finished-run log and open its session. |
| `schedules.proposals` | `ScheduleProposalsDialog` | Review and decide an agent's proposed schedule. |
| `session.configure` | `SessionConfigPanel` | Configure the active session's participants and models. |
| `session.delete` | `SessionDeleteDialog` | Confirm deleting a session. |
| `session.move` | `SessionMoveDialog` | Move a session into a project. |
| `session.rename` | `SessionRenameDialog` | Rename a session. |
| `team.create` | `TeamCreateDialog` | Name a new team before choosing its roster and brief. |
| `toolbox.archive` | `ToolboxArchiveDialog` | Confirm archiving or restoring one tool. |
| `toolbox.edit` | `ToolboxDialog` | Create or edit one local tool. |
| `toolbox.proposals` | `ToolboxProposalsDialog` | Review and decide an agent's tool proposal. |
| `view.agents` | `AgentsView` | Roster of app agents and OpenCode agents. |
| `view.projects` | `ProjectsView` | Project folders, their sessions and management actions. |
| `view.schedules` | `SchedulesView` | Manage recurring agent prompts or tool runs and their run status. |
| `view.sessions` | `SessionsView` | Sessions with project subtitles, sorting, and filters. |
| `view.settings` | `SettingsPane` | Settings surface with General, Look and feel, Toolbox, MCP, Agents, and Modules. |
| `view.toolbox` | `ToolboxView` | Browse, inspect, create, run, and archive local tools. |

Find one before building one: `node scripts/anti-slop/check-surfaces.mjs --find "<job>"`.

