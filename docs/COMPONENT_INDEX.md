# Component Index

<!-- generated: run `node scripts/anti-slop/generate-component-index.mjs` to regenerate -->

Inventory of shared layouts, components, hooks, services, and utilities under `src/`. 159 files, 304 exports.

> Rule of use: before creating any new component, hook, or utility, check this file first (see the `reuse-before-create` skill). When you add a shared abstraction, rerun the generator and fill in the "When to use" column.

## Layouts (5)

| File | Export | When to use |
|---|---|---|
| `renderer/src/components/common/layout.tsx` | `Title` | One-line title in a row, card, or pane header. |
| `renderer/src/components/common/layout.tsx` | `MetaText` | Small muted line under a title or beside a row. |
| `renderer/src/components/common/layout.tsx` | `Grow` | Takes the leftover width of a flex row and clips its content. |
| `renderer/src/components/common/layout.tsx` | `Stack` | Vertical stack with the standard 12px rhythm. |
| `renderer/src/components/common/layout.tsx` | `PageColumn` | Full-height page column whose inner area owns the scrolling. |

## Components (85)

| File | Export | When to use |
|---|---|---|
| `renderer/src/App.tsx` | `App` | Render the application shell. |
| `renderer/src/components/activity/activity-list.tsx` | `ActivityList` | Show the active session's tool calls in the activity tab. |
| `renderer/src/components/agents/agent-avatar-dialog.tsx` | `AgentAvatarDialog` | Pick the icon style, role, and background for an agent avatar. |
| `renderer/src/components/agents/agent-manager.tsx` | `AgentManager` | Manage the selected agent's profile and appearance. |
| `renderer/src/components/chat/approval-card.tsx` | `ApprovalCard` | Ask the user to allow or deny a tool before it runs. |
| `renderer/src/components/chat/chat-pane.tsx` | `ChatPane` | Render the active session's turns and the composer. |
| `renderer/src/components/chat/composer-error.tsx` | `ComposerError` | Show the last prompt error above the composer. |
| `renderer/src/components/chat/composer.tsx` | `Composer` | Capture a prompt and submit it to the active session. |
| `renderer/src/components/chat/turn-view.tsx` | `TurnView` | Render one chat turn, including text, reasoning, and tools. |
| `renderer/src/components/common/background-swatches.tsx` | `BackgroundSwatches` | Swatches for transparent, preset, and custom avatar backgrounds. |
| `renderer/src/components/common/create-dialog.tsx` | `CreateDialog` | Dialog chrome for "name it, then create it" flows. |
| `renderer/src/components/common/enum-select.tsx` | `EnumSelect` | A compact select over a fixed set of string values. |
| `renderer/src/components/common/enum-select.tsx` | `EnumOption` *(type)* | A labelled value/label pair for a select control. |
| `renderer/src/components/common/field-label.tsx` | `FieldLabel` | Small label used above compact form controls. |
| `renderer/src/components/common/hint-text.tsx` | `HintText` | Small status or hint line inside a pane. |
| `renderer/src/components/common/labeled-field.tsx` | `LabeledField` | A form control stacked under its field label. |
| `renderer/src/components/common/search-field.tsx` | `SearchField` | Single-line search input with a clear action. |
| `renderer/src/components/common/section-heading.tsx` | `SectionHeading` | Title and hint above a group of form controls or a list. |
| `renderer/src/components/common/toggle-switch.tsx` | `ToggleSwitch` | Accessible on/off switch used across settings. |
| `renderer/src/components/explorer/explorer-view.tsx` | `ExplorerView` | Browse the active agent's workspace one folder at a time. |
| `renderer/src/components/settings/agent-settings.tsx` | `AgentSettings` | Roles, teams, and avatar styles for the agent system. |
| `renderer/src/components/settings/agent-settings.tsx` | `AgentSection` *(type)* | The agent-system settings sections. |
| `renderer/src/components/settings/avatar-packs-settings.tsx` | `AvatarPacksSettings` | Enable or disable avatar styles, and choose the default style and background. |
| `renderer/src/components/settings/confirm-dialog.tsx` | `ConfirmDialog` | Confirm a destructive or discard action without leaving the current panel. |
| `renderer/src/components/settings/general-settings.tsx` | `GeneralSettings` | Read-only app and connection details. |
| `renderer/src/components/settings/module-dialog.tsx` | `ModuleDialog` | Explain one module and let the user toggle it. |
| `renderer/src/components/settings/modules-settings.tsx` | `ModulesSettings` | Settings tab listing every bundled module and its toggle. |
| `renderer/src/components/settings/panel-flow.tsx` | `PanelFlow` | Show a list until an item is selected, then its detail. |
| `renderer/src/components/settings/panel-flow.tsx` | `DetailHeader` | Back control at the top of a detail panel; focuses itself on open. |
| `renderer/src/components/settings/role-browser.tsx` | `RoleBrowser` | Search and filter the role cards, with a New role card first. |
| `renderer/src/components/settings/role-create-dialog.tsx` | `RoleCreateDialog` | Name a new role, then hand it to the editor. |
| `renderer/src/components/settings/role-editor.tsx` | `RoleEditor` | Edit one role and report whether it differs from the saved role. |
| `renderer/src/components/settings/role-editor.tsx` | `RolePatch` *(type)* | Editable role fields. |
| `renderer/src/components/settings/roles-settings.tsx` | `RolesSettings` | Role library: browse the grid, then edit one role at a time. |
| `renderer/src/components/settings/settings-cards.tsx` | `CardGrid` | Responsive grid for settings cards. |
| `renderer/src/components/settings/settings-cards.tsx` | `SettingsCard` | Clickable card that opens an item's detail panel. |
| `renderer/src/components/settings/settings-cards.tsx` | `AddCard` | Dashed grid card that creates a new item. |
| `renderer/src/components/settings/settings-nav.tsx` | `SettingsNav` | Settings rail: top-level pages with the agent sections in an accordion. |
| `renderer/src/components/settings/settings-nav.tsx` | `SettingsTab` *(type)* | Every page reachable from the settings rail. |
| `renderer/src/components/settings/settings-pane.tsx` | `SettingsPane` | Full-width settings surface, opened from the far-left cog. |
| `renderer/src/components/settings/teams-settings.tsx` | `TeamsSettings` | Team grid and one-team editor for Settings. |
| `renderer/src/components/shell/agent-avatar.tsx` | `AgentAvatar` | Agent identity: a role icon on a background, or initials as a fallback. |
| `renderer/src/components/shell/agent-avatar.tsx` | `OPEN_CODE_COLOR` | Neutral colour used for OpenCode agents. |
| `renderer/src/components/shell/agent-picker.tsx` | `AgentPicker` | Change the active session's agent. |
| `renderer/src/components/shell/agent-preset-picker.tsx` | `AgentPresetPicker` | Preset chooser for the create-agent dialog. |
| `renderer/src/components/shell/agents-view.tsx` | `AgentsView` | List the app agents for management and show OpenCode agents read-only. |
| `renderer/src/components/shell/app-sidebar.tsx` | `AppSidebar` | Host the agent header and the active panel view. |
| `renderer/src/components/shell/connection-badge.tsx` | `ConnectionBadge` | Show whether the OpenCode service is connected. |
| `renderer/src/components/shell/create-agent-dialog.tsx` | `CreateAgentDialog` | Create a new agent with its own workspace. |
| `renderer/src/components/shell/model-picker.tsx` | `ModelPicker` | Change the active session's model. |
| `renderer/src/components/shell/new-session-dialog.tsx` | `NewSessionDialog` | Pick the workspace agent and OpenCode agent for a new session. |
| `renderer/src/components/shell/select-field.tsx` | `SelectField` | Render a compact native select used by the session controls. |
| `renderer/src/components/shell/select-field.tsx` | `SelectOption` *(type)* | One option in a compact select control. |
| `renderer/src/components/shell/session-actions.tsx` | `SessionActions` | Offer rename and delete actions for a session. |
| `renderer/src/components/shell/session-delete-dialog.tsx` | `SessionDeleteDialog` | Confirm and delete a session. |
| `renderer/src/components/shell/session-filters.tsx` | `SessionFilters` | Compact search, agent filter, and new-session actions for the session list. |
| `renderer/src/components/shell/session-rename-dialog.tsx` | `SessionRenameDialog` | Edit a session's title in a dialog. |
| `renderer/src/components/shell/session-row.tsx` | `SessionRow` | One session row with its agent icon and hover actions. |
| `renderer/src/components/shell/sessions-view.tsx` | `SessionsView` | List every agent's sessions with search and an agent filter. |
| `renderer/src/components/shell/sidebar-nav.tsx` | `SidebarNav` | Far-left view nav for the sessions panel, VS Code style. |
| `renderer/src/components/shell/top-bar.tsx` | `TopBar` | Show the active bot and session with the run controls. |
| `renderer/src/components/teams/board-card.tsx` | `BoardCard` | One board card: the body opens the edit sheet, the menu moves it between stages. |
| `renderer/src/components/teams/card-sheet.tsx` | `CardSheet` | Left sheet that creates or edits one mission card. |
| `renderer/src/components/teams/dependency-picker.tsx` | `DependencyPicker` | Pick the cards this one waits on: searchable, grouped by stage, chips for the chosen ones. |
| `renderer/src/components/teams/mission-board.tsx` | `MissionBoard` | Kanban board for one mission: columns per stage, sheets for editing. |
| `renderer/src/components/teams/mission-card.tsx` | `MissionCard` | A mission in the team overview, with progress and blocked work. |
| `renderer/src/components/teams/mission-create-dialog.tsx` | `MissionCreateDialog` | Create a mission from a team's workflow. |
| `renderer/src/components/teams/mission-delete-button.tsx` | `MissionDeleteButton` | Delete the open mission, leaving its workspace on disk. |
| `renderer/src/components/teams/room-name-dialog.tsx` | `RoomNameDialog` | Name a room on create, or rename an existing one. |
| `renderer/src/components/teams/room-view.tsx` | `RoomView` | Talk with a team's lead; the transcript is the room's session. |
| `renderer/src/components/teams/team-create-dialog.tsx` | `TeamCreateDialog` | Create a team, optionally with a leader as its first member. |
| `renderer/src/components/teams/team-editor-actions.tsx` | `TeamEditorActions` | Save and destructive team actions, including the delete confirmation. |
| `renderer/src/components/teams/team-editor.tsx` | `TeamEditor` | Edit a team's identity, members, workflow, home, and instructions. |
| `renderer/src/components/teams/team-fields.tsx` | `LeaderPicker` | Choose the team leader from the app agents. |
| `renderer/src/components/teams/team-fields.tsx` | `MemberList` | Toggle app agents into the team roster. |
| `renderer/src/components/teams/team-manager.tsx` | `TeamManager` | Main column for the selected team: rooms, missions, and their views. |
| `renderer/src/components/teams/team-overview.tsx` | `TeamOverview` | Team context plus its rooms and mission grid. |
| `renderer/src/components/teams/team-summary.tsx` | `TeamSummary` | The durable identity, members, workflow, and home of a team. |
| `renderer/src/components/teams/teams-view.tsx` | `TeamsView` | Sidebar roster of durable teams, selected for missions. |
| `renderer/src/components/teams/workflow-editor.tsx` | `WorkflowEditor` | Edit the ordered stages of a team workflow. The last stage is Done. |
| `renderer/src/components/tools/browser-pane.tsx` | `BrowserPane` | Placeholder until the browser provider is connected. |
| `renderer/src/components/tools/empty-pane.tsx` | `EmptyPane` | Centered empty state shared by the tool panels. |
| `renderer/src/components/tools/preview-pane.tsx` | `PreviewPane` | Show the file selected in Explorer, ready for real previews. |
| `renderer/src/components/tools/terminal-pane.tsx` | `TerminalPane` | Placeholder until the persistent terminal lands. |
| `renderer/src/components/tools/tool-panel.tsx` | `ToolPanel` | Resizable right-hand surface driven by the enabled tool panel modules. |

## Services (7)

| File | Export | When to use |
|---|---|---|
| `main/opencode/adapter/catalog.ts` | `OpenCodeCatalog` | Read models and agents for a workspace from OpenCode. |
| `main/opencode/adapter/connection.ts` | `OpenCodeConnection` | Discover or start the service and hold one authenticated client. |
| `main/opencode/adapter/connection.ts` | `Client` *(type)* | The generated OpenCode client type shared by the adapters. |
| `main/opencode/adapter/events.ts` | `OpenCodeEvents` | Turn the OpenCode SSE stream into normalized app events. |
| `main/opencode/adapter/index.ts` | `createOpenCodeAdapter` | Compose the OpenCode adapters into the port the supervisor consumes. |
| `main/opencode/adapter/permissions.ts` | `OpenCodePermissions` | Answer pending tool-permission requests from the UI. |
| `main/opencode/adapter/sessions.ts` | `OpenCodeSessions` | Own session lifecycle, prompts, and model/agent switching. |

## Utils (4)

| File | Export | When to use |
|---|---|---|
| `renderer/src/lib/agent-icons.ts` | `agentIconFor` | Resolve an agent's icon to a bundled asset URL. |
| `renderer/src/lib/agent-icons.ts` | `AGENT_BACKGROUND_COLORS` | Background swatches offered by the avatar picker. |
| `renderer/src/lib/agent-icons.ts` | `AGENT_ICON_PACKS` | Every bundled style with its role-to-URL map, in menu order. |
| `renderer/src/lib/agent-icons.ts` | `AgentIconPack` *(type)* | One bundled icon style and the role assets it contains. |

## Types (141)

| File | Export | When to use |
|---|---|---|
| `main/bots/registry.ts` | `BotRegistry` | Store and create bots, and keep every bot workspace scaffolded. |
| `main/bots/registry.ts` | `BotPatch` *(type)* | A partial update to an agent profile. |
| `main/composition.ts` | `createServices` | Construct the main-process services once at app startup. |
| `main/composition.ts` | `Services` *(type)* | The wired services that IPC and the supervisor depend on. |
| `main/computer/provider.ts` | `FileCapability` *(type)* | Read-only file access exposed to the workspace pane. |
| `main/computer/provider.ts` | `ComputerCapabilities` *(type)* | Describe what a computer backend can currently do. |
| `main/computer/provider.ts` | `ComputerProvider` *(type)* | The seam for a bot computer; v1 implements the workspace only. |
| `main/opencode/normalize/types.ts` | `RawEvent` *(type)* | The minimal event shape the normalizer reads from OpenCode. |
| `main/opencode/normalize/types.ts` | `RawSessionInfo` *(type)* | The session fields the sidebar actually uses. |
| `main/opencode/normalize/types.ts` | `RawToolState` *(type)* | The tool-state fields shared by live events and persisted messages. |
| `main/opencode/normalize/types.ts` | `RawAssistantContent` *(type)* | One assistant content block: text, reasoning, or tool. |
| `main/opencode/normalize/types.ts` | `RawUserMessage` *(type)* | A persisted user message. |
| `main/opencode/normalize/types.ts` | `RawAssistantMessage` *(type)* | A persisted assistant message and its content blocks. |
| `main/opencode/normalize/types.ts` | `RawMessage` *(type)* | Any persisted message the normalizer may encounter. |
| `main/opencode/port.ts` | `CreateSessionRequest` *(type)* | What the app must provide to start a session. |
| `main/opencode/port.ts` | `OpenCodePort` *(type)* | The OpenCode surface the rest of main depends on; adapters implement it. |
| `main/roles/registry.ts` | `RoleRegistry` | Store the role library, seeding the shipped roles on first read. |
| `main/roles/registry.ts` | `RolePatch` *(type)* | A partial update to a role. |
| `renderer/src/components/settings/role-filter.ts` | `filterRoles` | Filter roles by a case-insensitive name/summary query and built-in/custom origin. |
| `renderer/src/components/settings/role-filter.ts` | `RoleKind` *(type)* | Which role origins a filter keeps. |
| `renderer/src/plugins/types.ts` | `PluginDefinition` *(type)* | A bundled code unit that registers modules. |
| `renderer/src/plugins/types.ts` | `ModuleDefinition` *(type)* | A user-facing feature with metadata and optional contributions. |
| `renderer/src/plugins/types.ts` | `ModuleContributions` *(type)* | The extension points a module can fill. |
| `renderer/src/plugins/types.ts` | `AgentPreset` *(type)* | A starting set of standing instructions for a new agent. |
| `renderer/src/plugins/types.ts` | `ViewContribution` *(type)* | A nav entry and the panel body it renders. |
| `renderer/src/plugins/types.ts` | `ToolPanelContribution` *(type)* | A tab in the right-hand tool panel. |
| `renderer/src/plugins/use-modules.ts` | `useModules` | Every module in the build, enabled or not. |
| `renderer/src/plugins/use-modules.ts` | `useEnabledViews` | Enabled views in display order. |
| `renderer/src/plugins/use-modules.ts` | `useEnabledToolPanels` | Enabled tool panels in display order. |
| `renderer/src/plugins/use-modules.ts` | `useAgentPresets` | Agent presets contributed by enabled modules. |
| `renderer/src/plugins/use-modules.ts` | `ResolvedModule` *(type)* | A module plus its resolved enablement for this user. |
| `renderer/src/plugins/use-modules.ts` | `ResolvedView` *(type)* | A view contribution with the module that owns it. |
| `renderer/src/plugins/use-modules.ts` | `ResolvedToolPanel` *(type)* | A tool panel contribution with the module that owns it. |
| `renderer/src/plugins/use-modules.ts` | `ResolvedAgentPreset` *(type)* | An agent preset with the module that owns it. |
| `renderer/src/stores/app-state.ts` | `BotUpdate` *(type)* | A partial update to an agent profile. |
| `renderer/src/stores/app-state.ts` | `AppState` *(type)* | The renderer app state contract. |
| `renderer/src/stores/event-reducer.ts` | `applyEvent` | Pure reducer that applies one app event to chat state. |
| `renderer/src/stores/event-reducer.ts` | `RunState` *(type)* | The run lifecycle shown for a session. |
| `renderer/src/stores/event-reducer.ts` | `ReducerState` *(type)* | The slice of state the event reducer owns. |
| `shared/api.ts` | `DesktopApi` *(type)* | The narrow IPC surface exposed to the renderer as window.api. |
| `shared/contracts.ts` | `modelRefSchema` | Validate a provider/model reference at the IPC boundary. |
| `shared/contracts.ts` | `createBotSchema` | Validate a new bot name and optional standing instructions. |
| `shared/contracts.ts` | `updateBotSchema` | Validate an agent profile update. |
| `shared/contracts.ts` | `createSessionSchema` | Validate a session creation request. |
| `shared/contracts.ts` | `sessionIDSchema` | Validate a session-scoped IPC input. |
| `shared/contracts.ts` | `botIDSchema` | Validate a bot-scoped IPC input. |
| `shared/contracts.ts` | `workspaceListSchema` | Validate a workspace listing request. |
| `shared/contracts.ts` | `promptSchema` | Validate a prompt before it reaches the agent. |
| `shared/contracts.ts` | `setModelSchema` | Validate a session model switch. |
| `shared/contracts.ts` | `setAgentSchema` | Validate a session agent switch. |
| `shared/contracts.ts` | `renameSessionSchema` | Validate a session rename request. |
| `shared/contracts.ts` | `permissionReplySchema` | Validate an approval decision. |
| `shared/contracts.ts` | `CreateBotInput` *(type)* | Inferred input for creating a bot. |
| `shared/contracts.ts` | `UpdateBotInput` *(type)* | Inferred input for updating an agent profile. |
| `shared/contracts.ts` | `CreateSessionInput` *(type)* | Inferred input for creating a session. |
| `shared/contracts.ts` | `PromptInput` *(type)* | Inferred input for sending a prompt. |
| `shared/contracts.ts` | `SetModelInput` *(type)* | Inferred input for switching a session model. |
| `shared/contracts.ts` | `SetAgentInput` *(type)* | Inferred input for switching a session agent. |
| `shared/contracts.ts` | `RenameSessionInput` *(type)* | Inferred input for renaming a session. |
| `shared/contracts.ts` | `PermissionReplyInput` *(type)* | Inferred input for replying to a permission request. |
| `shared/events.ts` | `ToolUpdate` *(type)* | A partial tool update merged into an existing tool part. |
| `shared/events.ts` | `AppEvent` *(type)* | The normalized event union the renderer consumes. |
| `shared/labels.ts` | `label` | Resolve a label, interpolating `{name}` placeholders. |
| `shared/labels.ts` | `LabelKey` *(type)* | Every user-facing string this build can render. |
| `shared/role-contracts.ts` | `toolPermissionSchema` | Validate one role tool permission. |
| `shared/role-contracts.ts` | `roleToolPolicySchema` | Validate a role's tool policy. |
| `shared/role-contracts.ts` | `createRoleSchema` | Validate a new role. |
| `shared/role-contracts.ts` | `updateRoleSchema` | Validate a role update. |
| `shared/role-contracts.ts` | `roleIDSchema` | Validate a role-scoped request. |
| `shared/role-contracts.ts` | `CreateRoleInput` *(type)* | Inferred input for creating a role. |
| `shared/role-contracts.ts` | `UpdateRoleInput` *(type)* | Inferred input for updating a role. |
| `shared/roles.ts` | `roleName` | Human-readable name for a role slug. |
| `shared/roles.ts` | `buildDefaultRoles` | Build the shipped role library. |
| `shared/roles.ts` | `ROLE_TOOLS` | The tool capabilities a role can set defaults for. |
| `shared/roles.ts` | `DEFAULT_ROLE_TOOLS` | The starting tool policy for a new role. |
| `shared/roles.ts` | `AGENT_ROLES` | The canonical icon role slugs, in display order. |
| `shared/roles.ts` | `DEFAULT_ROLE_ID` | The role used when an agent has no explicit role. |
| `shared/roles.ts` | `RoleTool` *(type)* | A capability that a role can expose to its agents by default. |
| `shared/room-contracts.ts` | `createRoomSchema` | Validate a new room. |
| `shared/room-contracts.ts` | `updateRoomSchema` | Validate a room rename. |
| `shared/room-contracts.ts` | `roomIDSchema` | Validate a room-scoped request. |
| `shared/room-contracts.ts` | `CreateRoomInput` *(type)* | Inferred input for opening a room. |
| `shared/room-contracts.ts` | `UpdateRoomInput` *(type)* | Inferred input for renaming a room. |
| `shared/settings.ts` | `settingsSchema` | Validate persisted user settings read from disk. |
| `shared/settings.ts` | `setModuleSchema` | Validate a module enablement change. |
| `shared/settings.ts` | `setOpenCodeAgentsSchema` | Validate the OpenCode-agent visibility change. |
| `shared/settings.ts` | `setAvatarPackSchema` | Validate an avatar-pack enablement change. |
| `shared/settings.ts` | `setDefaultAvatarPackSchema` | Validate a default avatar-pack change. |
| `shared/settings.ts` | `setDefaultAvatarBackgroundSchema` | Validate a default avatar-background change. |
| `shared/settings.ts` | `Settings` *(type)* | Persisted per-user settings; module and agent overrides start empty. |
| `shared/settings.ts` | `SetModuleInput` *(type)* | Inferred input for toggling a module. |
| `shared/settings.ts` | `SetOpenCodeAgentsInput` *(type)* | Inferred input for toggling OpenCode-agent visibility. |
| `shared/settings.ts` | `SetAvatarPackInput` *(type)* | Inferred input for toggling an avatar pack. |
| `shared/settings.ts` | `SetDefaultAvatarPackInput` *(type)* | Inferred input for choosing the default avatar pack. |
| `shared/settings.ts` | `SetDefaultAvatarBackgroundInput` *(type)* | Inferred input for choosing the default avatar background. |
| `shared/team-contracts.ts` | `teamStageSchema` | Validate one ordered workflow stage. |
| `shared/team-contracts.ts` | `createTeamSchema` | Validate a new team. |
| `shared/team-contracts.ts` | `updateTeamSchema` | Validate a team update. |
| `shared/team-contracts.ts` | `teamIDSchema` | Validate a team-scoped request. |
| `shared/team-contracts.ts` | `createMissionSchema` | Validate a new mission. |
| `shared/team-contracts.ts` | `updateMissionSchema` | Validate a mission update. |
| `shared/team-contracts.ts` | `missionIDSchema` | Validate a mission-scoped request. |
| `shared/team-contracts.ts` | `createCardSchema` | Validate a new mission card. |
| `shared/team-contracts.ts` | `updateCardSchema` | Validate a card update. |
| `shared/team-contracts.ts` | `cardRequestSchema` | Validate a card-scoped request. |
| `shared/team-contracts.ts` | `CreateTeamInput` *(type)* | Inferred inputs for team and mission mutations. |
| `shared/team-contracts.ts` | `UpdateTeamInput` *(type)* | Inferred input for a team update. |
| `shared/team-contracts.ts` | `CreateMissionInput` *(type)* | Inferred input for creating a mission. |
| `shared/team-contracts.ts` | `UpdateMissionInput` *(type)* | Inferred input for a mission update. |
| `shared/team-contracts.ts` | `CreateCardInput` *(type)* | Inferred input for creating a card. |
| `shared/team-contracts.ts` | `UpdateCardInput` *(type)* | Inferred input for updating a card. |
| `shared/team-types.ts` | `TeamStage` *(type)* | One ordered stage in a team workflow. |
| `shared/team-types.ts` | `Team` *(type)* | A durable group of agents with a shared home and workflow. |
| `shared/team-types.ts` | `MissionCard` *(type)* | One card on a mission board. |
| `shared/team-types.ts` | `MissionStatus` *(type)* | The lifecycle of a mission. |
| `shared/team-types.ts` | `Mission` *(type)* | A goal with a board; its stages are snapshotted from the team workflow. |
| `shared/team-types.ts` | `TeamLibrary` *(type)* | All persisted team and mission data. |
| `shared/team-types.ts` | `Room` *(type)* | A standing conversation with a team's lead. |
| `shared/team-types.ts` | `CreatedRoom` *(type)* | A new room plus the session that backs it. |
| `shared/team-types.ts` | `StartCardResult` *(type)* | The result of starting a card run. |
| `shared/team-types.ts` | `ReportSource` *(type)* | Where a captured card report came from. |
| `shared/team-types.ts` | `CapturedReport` *(type)* | A card report captured from a run. |
| `shared/types.ts` | `ConnectionStatus` *(type)* | Lifecycle of the OpenCode connection shown in the UI. |
| `shared/types.ts` | `ServerStatus` *(type)* | Connection state plus the server identity when known. |
| `shared/types.ts` | `ModelRef` *(type)* | A provider/model pair used by sessions and prompts. |
| `shared/types.ts` | `ModelOption` *(type)* | A model as offered by the picker. |
| `shared/types.ts` | `AgentOption` *(type)* | An agent as offered by the picker. |
| `shared/types.ts` | `AgentIconRef` *(type)* | A bundled role icon chosen for an agent avatar. |
| `shared/types.ts` | `ToolPermission` *(type)* | A permission for one tool capability. |
| `shared/types.ts` | `AgentRole` *(type)* | A reusable agent role with default instructions and tool access. |
| `shared/types.ts` | `Bot` *(type)* | A persisted bot with its workspace location. |
| `shared/types.ts` | `SessionSummary` *(type)* | The session fields the sidebar and top bar need. |
| `shared/types.ts` | `TextPart` *(type)* | Assistant text, streaming or complete. |
| `shared/types.ts` | `ReasoningPart` *(type)* | Assistant reasoning, collapsed in the transcript. |
| `shared/types.ts` | `ToolStatus` *(type)* | The visible lifecycle of a tool call. |
| `shared/types.ts` | `ToolPart` *(type)* | One tool call in the transcript. |
| `shared/types.ts` | `ApprovalPart` *(type)* | One pending or answered permission request. |
| `shared/types.ts` | `Part` *(type)* | Any renderable piece of an assistant turn. |
| `shared/types.ts` | `ChatTurn` *(type)* | One user or assistant turn in a session. |
| `shared/types.ts` | `FileEntry` *(type)* | One entry in the workspace file pane. |
| `shared/types.ts` | `Bootstrap` *(type)* | The initial payload the renderer needs to start. |

## Modules (62)

| File | Export | When to use |
|---|---|---|
| `main/bots/workspace.ts` | `buildAgentsDocument` | Compose the starter AGENTS.md, including optional standing instructions. |
| `main/bots/workspace.ts` | `scaffoldWorkspace` | Create the files a new bot needs without overwriting user edits. |
| `main/computer/workspace-provider.ts` | `WorkspaceProvider` | Expose one bot workspace directory through the computer port. |
| `main/ipc/handlers/app.ts` | `registerAppHandlers` | Register bootstrap and bot-creation handlers. |
| `main/ipc/handlers/permissions.ts` | `registerPermissionHandlers` | Register permission listing and approval handlers. |
| `main/ipc/handlers/roles.ts` | `registerRoleHandlers` | Register role library reads and mutations. |
| `main/ipc/handlers/sessions.ts` | `registerSessionHandlers` | Register session lifecycle and prompt handlers. |
| `main/ipc/handlers/settings.ts` | `registerSettingsHandlers` | Register settings reads, module toggles, visibility, and avatar defaults. |
| `main/ipc/handlers/teams.ts` | `registerTeamHandlers` | Register team, mission, and card handlers. |
| `main/ipc/handlers/workspace.ts` | `registerWorkspaceHandlers` | Register read-only workspace listing handlers. |
| `main/ipc/require-bot.ts` | `requireBot` | Resolve a bot by id, throwing when the id is unknown. |
| `main/ipc/router.ts` | `registerIpc` | Register every IPC handler group against the main-process services. |
| `main/opencode/normalize/content.ts` | `textFromContent` | Flatten OpenCode tool content into displayable text. |
| `main/opencode/normalize/event.ts` | `normalizeEvent` | Map one OpenCode event to one app event, or null when irrelevant. |
| `main/opencode/normalize/session.ts` | `toSessionSummary` | Project an OpenCode session into the sidebar summary shape. |
| `main/opencode/normalize/session.ts` | `toModelOption` | Project an OpenCode model into the picker shape. |
| `main/opencode/normalize/session.ts` | `toAgentOption` | Project an OpenCode agent into the picker shape. |
| `main/opencode/normalize/session.ts` | `toApprovalPart` | Project a pending permission request into the approval card shape. |
| `main/opencode/normalize/session.ts` | `toChatTurns` | Project persisted OpenCode messages into renderable chat turns. |
| `main/opencode/supervisor.ts` | `OpenCodeSupervisor` | Own the event loop, reconnect with backoff, and broadcast status. |
| `main/settings.ts` | `SettingsService` | Persist per-user settings (module overrides, visibility, avatar packs). |
| `main/storage/json-store.ts` | `JsonStore` | Small atomic JSON persistence for bots and settings. |
| `main/teams/cards.ts` | `CardRegistry` | Store mission cards: their stages, dependencies, reports, and runs. |
| `main/teams/library.ts` | `findMission` | Find one mission in the library, or fail loudly. |
| `main/teams/library.ts` | `replaceMission` | Swap one mission in the library, keeping the rest in order. |
| `main/teams/library.ts` | `findCard` | Find one card on a mission, or fail loudly. |
| `main/teams/missions.ts` | `MissionRegistry` | Store missions and their stage snapshots. Cards live in CardRegistry. |
| `main/teams/prompt.ts` | `buildCardPrompt` | The initial prompt for a card run. |
| `main/teams/registry.ts` | `TeamRegistry` | Store teams, their homes, memberships, and workflow templates. |
| `main/teams/reports.ts` | `reportPath` | Where a card run should write its report. |
| `main/teams/reports.ts` | `lastAssistantText` | The last assistant reply's text, used when no report file was written. |
| `main/teams/reports.ts` | `ReportService` | Capture card reports from the report file, falling back to the transcript. |
| `main/teams/room-runner.ts` | `RoomRunner` | Open a room: pick the lead, prepare the space, and start its session. |
| `main/teams/rooms.ts` | `buildRoomDocument` | Compose the AGENTS.md that gives a room its standing role. |
| `main/teams/rooms.ts` | `RoomRegistry` | Store rooms beside their teams, including the session that holds the talk. |
| `main/teams/runner.ts` | `TeamRunner` | Resolve a card to an agent, a workspace, and an OpenCode session. |
| `main/teams/store.ts` | `TeamStore` | Shared JSON persistence for teams, their rooms, and their missions. |
| `renderer/src/components/settings/role-icon.ts` | `roleIcon` | Resolve a role's icon role to the default pack asset and colour. |
| `renderer/src/components/settings/use-panel-flow.ts` | `usePanelFlow` | Track which item in a collection is open in a detail panel, and hand focus |
| `renderer/src/components/shell/session-filter.ts` | `botFilter` | Encode an app agent as a session filter value. |
| `renderer/src/components/shell/session-filter.ts` | `openCodeFilter` | Encode an OpenCode agent as a session filter value. |
| `renderer/src/components/shell/session-filter.ts` | `filterSessions` | Filter sessions by a case-insensitive title query and an encoded agent filter. |
| `renderer/src/components/teams/team-draft.ts` | `useTeamDraft` | Editable team draft plus its save/delete actions. |
| `renderer/src/hooks/use-active-session.ts` | `useActiveSession` | The session the app is currently showing, if any. |
| `renderer/src/hooks/use-active-session.ts` | `useActiveTurns` | The active session's chat turns, empty when nothing is open. |
| `renderer/src/plugins/builtin.ts` | `corePlugin` | The modules compiled into this build, in nav order. |
| `renderer/src/plugins/registry.ts` | `isModuleEnabled` | Resolve enablement: required wins, then user settings, build config, default. |
| `renderer/src/plugins/registry.ts` | `moduleRegistry` | The registry populated by the bundled plugins. |
| `renderer/src/plugins/registry.ts` | `ModuleRegistry` | Owns the bundled module definitions; one instance is populated at startup. |
| `renderer/src/stores/agent-settings-store.ts` | `useAgentSettingsStore` | Role library and avatar-pack settings. |
| `renderer/src/stores/app-store.ts` | `useAppStore` | The renderer app store; select narrow slices from it. |
| `renderer/src/stores/store-utils.ts` | `messageOf` | Turn an unknown thrown value into a display string. |
| `renderer/src/stores/store-utils.ts` | `localID` | Generate a temporary id for an optimistic local row. |
| `renderer/src/stores/store-utils.ts` | `settle` | Run one store mutation and fold its result into state. |
| `renderer/src/stores/team-store.ts` | `useTeamStore` | Durable teams, missions, and mission cards. |
| `shared/config.ts` | `appConfig` | Build-time configuration: user-facing labels and module defaults. |
| `shared/team-workflow.ts` | `doneStageID` | The last stage of a workflow is its Done column. |
| `shared/team-workflow.ts` | `isCardDone` | A card is done when it sits in the last stage. |
| `shared/team-workflow.ts` | `isCardBlocked` | A card is blocked while any dependency is still outside the Done stage. |
| `shared/team-workflow.ts` | `cardsByStage` | Group cards by their stage, keeping the workflow order. |
| `shared/team-workflow.ts` | `createsDependencyCycle` | True when adding these dependencies would make the card part of a cycle. |
| `shared/team-workflow.ts` | `resolveDependencies` | Clean a proposed dependency list: unique, never self-referencing, existing, |

## Manual Notes

(Add notes here; they are preserved when the index is regenerated.)
