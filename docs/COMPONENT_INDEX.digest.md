# Component Index — digest

<!-- generated: run `node scripts/anti-slop/generate-component-index.mjs` to regenerate -->

136 modules, 265 exports under `src/`. Full "When to use" descriptions live in [docs/COMPONENT_INDEX.md](COMPONENT_INDEX.md) — grep it by concept before creating a component, hook, or utility (see `reuse-before-create`).

| Module | Exports |
|---|---|
| `main/bots/registry.ts` | 2: BotRegistry, BotPatch |
| `main/bots/workspace.ts` | 3: buildAgentsDocument, scaffoldWorkspace, writeAgentsDocument |
| `main/chats/registry.ts` | 5: chatHandle, buildChatDocument, buildParticipantAgent, ChatRegistry, ResolvedParticipant |
| `main/chats/runner.ts` | 1: ChatRunner |
| `main/chats/store.ts` | 1: ChatStore |
| `main/composition.ts` | 2: createServices, Services |
| `main/computer/provider.ts` | 3: FileCapability, ComputerCapabilities, ComputerProvider |
| `main/computer/workspace-provider.ts` | 1: WorkspaceProvider |
| `main/ipc/handlers/app.ts` | 1: registerAppHandlers |
| `main/ipc/handlers/chats.ts` | 1: registerChatHandlers |
| `main/ipc/handlers/permissions.ts` | 1: registerPermissionHandlers |
| `main/ipc/handlers/roles.ts` | 1: registerRoleHandlers |
| `main/ipc/handlers/sessions.ts` | 1: registerSessionHandlers |
| `main/ipc/handlers/settings.ts` | 1: registerSettingsHandlers |
| `main/ipc/handlers/workspace.ts` | 1: registerWorkspaceHandlers |
| `main/ipc/require-bot.ts` | 1: requireBot |
| `main/ipc/router.ts` | 1: registerIpc |
| `main/opencode/adapter/catalog.ts` | 1: OpenCodeCatalog |
| `main/opencode/adapter/connection.ts` | 2: OpenCodeConnection, Client |
| `main/opencode/adapter/events.ts` | 1: OpenCodeEvents |
| `main/opencode/adapter/index.ts` | 1: createOpenCodeAdapter |
| `main/opencode/adapter/permissions.ts` | 1: OpenCodePermissions |
| `main/opencode/adapter/sessions.ts` | 1: OpenCodeSessions |
| `main/opencode/normalize/content.ts` | 1: textFromContent |
| `main/opencode/normalize/event.ts` | 1: normalizeEvent |
| `main/opencode/normalize/session.ts` | 5: toSessionSummary, toModelOption, toAgentOption, toApprovalPart, toChatTurns |
| `main/opencode/normalize/types.ts` | 7: RawEvent, RawSessionInfo, RawToolState, RawAssistantContent, RawUserMessage, RawAssistantMessage, RawMessage |
| `main/opencode/port.ts` | 2: CreateSessionRequest, OpenCodePort |
| `main/opencode/supervisor.ts` | 1: OpenCodeSupervisor |
| `main/roles/registry.ts` | 2: RoleRegistry, RolePatch |
| `main/settings.ts` | 1: SettingsService |
| `main/storage/json-store.ts` | 1: JsonStore |
| `renderer/src/App.tsx` | 1: App |
| `renderer/src/components/activity/activity-list.tsx` | 1: ActivityList |
| `renderer/src/components/agents/agent-avatar-dialog.tsx` | 1: AgentAvatarDialog |
| `renderer/src/components/agents/agent-manager.tsx` | 1: AgentManager |
| `renderer/src/components/agents/agent-setup.tsx` | 1: AgentSetup |
| `renderer/src/components/chat/approval-card.tsx` | 1: ApprovalCard |
| `renderer/src/components/chat/chat-pane.tsx` | 1: ChatPane |
| `renderer/src/components/chat/chat-participants.tsx` | 1: ChatParticipants |
| `renderer/src/components/chat/composer-error.tsx` | 1: ComposerError |
| `renderer/src/components/chat/composer.tsx` | 1: Composer |
| `renderer/src/components/chat/turn-view.tsx` | 1: TurnView |
| `renderer/src/components/common/background-swatches.tsx` | 1: BackgroundSwatches |
| `renderer/src/components/common/create-dialog.tsx` | 1: CreateDialog |
| `renderer/src/components/common/enum-select.tsx` | 2: EnumSelect, EnumOption |
| `renderer/src/components/common/field-label.tsx` | 1: FieldLabel |
| `renderer/src/components/common/hint-text.tsx` | 1: HintText |
| `renderer/src/components/common/labeled-field.tsx` | 1: LabeledField |
| `renderer/src/components/common/layout.tsx` | 6: Title, MetaText, Grow, Stack, PageColumn, Row |
| `renderer/src/components/common/search-field.tsx` | 1: SearchField |
| `renderer/src/components/common/toggle-switch.tsx` | 1: ToggleSwitch |
| `renderer/src/components/explorer/explorer-view.tsx` | 1: ExplorerView |
| `renderer/src/components/settings/agent-settings.tsx` | 2: AgentSettings, AgentSection |
| `renderer/src/components/settings/avatar-packs-settings.tsx` | 1: AvatarPacksSettings |
| `renderer/src/components/settings/confirm-dialog.tsx` | 1: ConfirmDialog |
| `renderer/src/components/settings/general-settings.tsx` | 1: GeneralSettings |
| `renderer/src/components/settings/module-dialog.tsx` | 1: ModuleDialog |
| `renderer/src/components/settings/modules-settings.tsx` | 1: ModulesSettings |
| `renderer/src/components/settings/panel-flow.tsx` | 2: PanelFlow, DetailHeader |
| `renderer/src/components/settings/role-browser.tsx` | 1: RoleBrowser |
| `renderer/src/components/settings/role-create-dialog.tsx` | 1: RoleCreateDialog |
| `renderer/src/components/settings/role-editor.tsx` | 2: RoleEditor, RolePatch |
| `renderer/src/components/settings/role-filter.ts` | 2: filterRoles, RoleKind |
| `renderer/src/components/settings/role-icon.ts` | 1: roleIcon |
| `renderer/src/components/settings/roles-settings.tsx` | 1: RolesSettings |
| `renderer/src/components/settings/settings-cards.tsx` | 3: CardGrid, SettingsCard, AddCard |
| `renderer/src/components/settings/settings-nav.tsx` | 2: SettingsNav, SettingsTab |
| `renderer/src/components/settings/settings-pane.tsx` | 1: SettingsPane |
| `renderer/src/components/settings/use-panel-flow.ts` | 1: usePanelFlow |
| `renderer/src/components/shell/agent-avatar.tsx` | 2: AgentAvatar, OPEN_CODE_COLOR |
| `renderer/src/components/shell/agent-picker.tsx` | 1: AgentPicker |
| `renderer/src/components/shell/agent-preset-picker.tsx` | 1: AgentPresetPicker |
| `renderer/src/components/shell/agents-view.tsx` | 1: AgentsView |
| `renderer/src/components/shell/app-sidebar.tsx` | 1: AppSidebar |
| `renderer/src/components/shell/chat-participant-picker.tsx` | 2: ChatParticipantPicker, ChatCandidate |
| `renderer/src/components/shell/connection-badge.tsx` | 1: ConnectionBadge |
| `renderer/src/components/shell/create-agent-dialog.tsx` | 1: CreateAgentDialog |
| `renderer/src/components/shell/model-picker.tsx` | 1: ModelPicker |
| `renderer/src/components/shell/new-session-dialog.tsx` | 1: NewSessionDialog |
| `renderer/src/components/shell/select-field.tsx` | 2: SelectField, SelectOption |
| `renderer/src/components/shell/session-actions.tsx` | 1: SessionActions |
| `renderer/src/components/shell/session-delete-dialog.tsx` | 1: SessionDeleteDialog |
| `renderer/src/components/shell/session-filter.ts` | 3: botFilter, openCodeFilter, filterSessions |
| `renderer/src/components/shell/session-filters.tsx` | 1: SessionFilters |
| `renderer/src/components/shell/session-rename-dialog.tsx` | 1: SessionRenameDialog |
| `renderer/src/components/shell/session-row.tsx` | 1: SessionRow |
| `renderer/src/components/shell/sessions-view.tsx` | 1: SessionsView |
| `renderer/src/components/shell/sidebar-nav.tsx` | 1: SidebarNav |
| `renderer/src/components/shell/top-bar.tsx` | 1: TopBar |
| `renderer/src/components/shell/use-new-conversation.ts` | 1: useNewConversation |
| `renderer/src/components/tools/browser-pane.tsx` | 1: BrowserPane |
| `renderer/src/components/tools/empty-pane.tsx` | 1: EmptyPane |
| `renderer/src/components/tools/preview-pane.tsx` | 1: PreviewPane |
| `renderer/src/components/tools/terminal-pane.tsx` | 1: TerminalPane |
| `renderer/src/components/tools/tool-panel.tsx` | 1: ToolPanel |
| `renderer/src/hooks/use-active-session.ts` | 2: useActiveSession, useActiveTurns |
| `renderer/src/lib/agent-icons.ts` | 4: agentIconFor, AGENT_BACKGROUND_COLORS, AGENT_ICON_PACKS, AgentIconPack |
| `renderer/src/lib/model-options.ts` | 3: modelValue, modelFromValue, modelSelectOptions |
| `renderer/src/plugins/builtin.ts` | 1: corePlugin |
| `renderer/src/plugins/registry.ts` | 3: isModuleEnabled, moduleRegistry, ModuleRegistry |
| `renderer/src/plugins/types.ts` | 6: PluginDefinition, ModuleDefinition, ModuleContributions, AgentPreset, ViewContribution, ToolPanelContribution |
| `renderer/src/plugins/use-modules.ts` | 8: useModules, useEnabledViews, useEnabledToolPanels, useAgentPresets, ResolvedModule, ResolvedView, ResolvedToolPanel, ResolvedAgentPreset |
| `renderer/src/stores/agent-settings-store.ts` | 1: useAgentSettingsStore |
| `renderer/src/stores/app-state.ts` | 2: BotUpdate, AppState |
| `renderer/src/stores/app-store.ts` | 1: useAppStore |
| `renderer/src/stores/chat-store.ts` | 1: useChatStore |
| `renderer/src/stores/event-reducer.ts` | 3: applyEvent, RunState, ReducerState |
| `renderer/src/stores/store-utils.ts` | 3: messageOf, localID, settle |
| `shared/agent-config.ts` | 4: resolveInstructions, resolveTools, resolveModel, resolveAgentSummary |
| `shared/api.ts` | 1: DesktopApi |
| `shared/chat-contracts.ts` | 4: createChatSchema, chatIDSchema, CreateChatParticipant, CreateChatInput |
| `shared/chat-types.ts` | 3: ChatParticipant, Chat, CreatedChat |
| `shared/config.ts` | 1: appConfig |
| `shared/contracts.ts` | 20: modelRefSchema, createBotSchema, updateBotSchema, createSessionSchema, sessionIDSchema, botIDSchema, workspaceListSchema, promptSchema, … (20) |
| `shared/events.ts` | 2: ToolUpdate, AppEvent |
| `shared/labels.ts` | 2: label, LabelKey |
| `shared/role-contracts.ts` | 7: toolPermissionSchema, roleToolPolicySchema, createRoleSchema, updateRoleSchema, roleIDSchema, CreateRoleInput, UpdateRoleInput |
| `shared/roles.ts` | 7: roleName, buildDefaultRoles, ROLE_TOOLS, DEFAULT_ROLE_TOOLS, AGENT_ROLES, DEFAULT_ROLE_ID, RoleTool |
| `shared/settings.ts` | 14: settingsSchema, setModuleSchema, setOpenCodeAgentsSchema, setAvatarPackSchema, setDefaultAvatarPackSchema, setDefaultAvatarBackgroundSchema, setAgentDefaultsSchema, Settings, … (14) |

… and 3 more module(s) — grep the full index.

> Capped at 120 modules so it can be loaded into every session; the full index is the source of truth.

> 14 user-facing surface(s) (+5 primitive(s)) are catalogued in [SURFACES.md](SURFACES.md) — one surface per capability; find one before adding one (`pnpm find:surface "job"`).
