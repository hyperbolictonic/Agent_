# Component Index — digest

<!-- generated: run `node scripts/anti-slop/generate-component-index.mjs` to regenerate -->

212 modules, 457 exports under `src/`. Full "When to use" descriptions live in [docs/COMPONENT_INDEX.md](COMPONENT_INDEX.md) — grep it by concept before creating a component, hook, or utility (see `reuse-before-create`).

| Module | Exports |
|---|---|
| `main/bots/registry.ts` | 2: BotRegistry, BotPatch |
| `main/bots/workspace.ts` | 3: buildAgentsDocument, scaffoldWorkspace, writeAgentsDocument |
| `main/chats/convert.ts` | 2: convertSession, ConvertDeps |
| `main/chats/participants.ts` | 1: resolveParticipants |
| `main/chats/project-session.ts` | 4: projectTeams, resolveProjectPool, teamParticipants, requireTeam |
| `main/chats/registry.ts` | 5: chatHandle, buildChatDocument, buildParticipantAgent, ChatRegistry, ResolvedParticipant |
| `main/chats/runner.ts` | 1: ChatRunner |
| `main/chats/store.ts` | 1: ChatStore |
| `main/composition.ts` | 2: createServices, Services |
| `main/computer/provider.ts` | 3: FileCapability, ComputerCapabilities, ComputerProvider |
| `main/computer/workspace-provider.ts` | 2: WorkspaceProvider, WorkspaceOptions |
| `main/ipc/handlers/app.ts` | 1: registerAppHandlers |
| `main/ipc/handlers/chats.ts` | 1: registerChatHandlers |
| `main/ipc/handlers/permissions.ts` | 1: registerPermissionHandlers |
| `main/ipc/handlers/projects.ts` | 1: registerProjectHandlers |
| `main/ipc/handlers/roles.ts` | 1: registerRoleHandlers |
| `main/ipc/handlers/sessions.ts` | 1: registerSessionHandlers |
| `main/ipc/handlers/settings.ts` | 1: registerSettingsHandlers |
| `main/ipc/handlers/teams.ts` | 1: registerTeamHandlers |
| `main/ipc/handlers/workspace.ts` | 1: registerWorkspaceHandlers |
| `main/ipc/require-bot.ts` | 1: requireBot |
| `main/ipc/router.ts` | 1: registerIpc |
| `main/opencode/adapter/catalog.ts` | 1: OpenCodeCatalog |
| `main/opencode/adapter/connection.ts` | 2: OpenCodeConnection, Client |
| `main/opencode/adapter/events.ts` | 1: OpenCodeEvents |
| `main/opencode/adapter/fork.ts` | 1: forkSession |
| `main/opencode/adapter/inbox.ts` | 1: inbox |
| `main/opencode/adapter/index.ts` | 1: createOpenCodeAdapter |
| `main/opencode/adapter/instructions.ts` | 1: setInstruction |
| `main/opencode/adapter/move.ts` | 1: moveSession |
| `main/opencode/adapter/permissions.ts` | 1: OpenCodePermissions |
| `main/opencode/adapter/sessions.ts` | 1: OpenCodeSessions |
| `main/opencode/normalize/content.ts` | 1: textFromContent |
| `main/opencode/normalize/event.ts` | 1: normalizeEvent |
| `main/opencode/normalize/session.ts` | 5: toSessionSummary, toModelOption, toAgentOption, toApprovalPart, toChatTurns |
| `main/opencode/normalize/types.ts` | 7: RawEvent, RawSessionInfo, RawToolState, RawAssistantContent, RawUserMessage, RawAssistantMessage, RawMessage |
| `main/opencode/port.ts` | 2: CreateSessionRequest, OpenCodePort |
| `main/opencode/supervisor.ts` | 1: OpenCodeSupervisor |
| `main/projects/config.ts` | 6: teamInstruction, rosterInstruction, removeProjectConfig, applyManagedBlock, writeProjectConfig, writeManagedAgents |
| `main/projects/handoff.ts` | 1: writeHandoffBrief |
| `main/projects/registry.ts` | 3: requireProjectFolder, ProjectRegistry, ProjectPatch |
| `main/roles/registry.ts` | 2: RoleRegistry, RolePatch |
| `main/settings.ts` | 1: SettingsService |
| `main/storage/json-store.ts` | 1: JsonStore |
| `main/teams/registry.ts` | 2: TeamRegistry, TeamPatch |
| `main/workspaces/git.ts` | 1: initializeWorkspaceRepo |
| `main/workspaces/locations.ts` | 3: folderName, workspaceFolder, WorkspaceLocations |
| `renderer/src/App.tsx` | 1: App |
| `renderer/src/components/activity/activity-list.tsx` | 1: ActivityList |
| `renderer/src/components/agents/agent-avatar-dialog.tsx` | 1: AgentAvatarDialog |
| `renderer/src/components/agents/agent-definition.tsx` | 1: AgentDefinition |
| `renderer/src/components/agents/agent-manager.tsx` | 1: AgentManager |
| `renderer/src/components/agents/agent-setup.tsx` | 1: AgentSetup |
| `renderer/src/components/agents/agent-skills.tsx` | 1: AgentSkills |
| `renderer/src/components/agents/model-slot.tsx` | 1: ModelSlot |
| `renderer/src/components/chat/approval-card.tsx` | 1: ApprovalCard |
| `renderer/src/components/chat/chat-pane.tsx` | 1: ChatPane |
| `renderer/src/components/chat/chat-participants.tsx` | 2: AddParticipantMenu, ChatParticipants |
| `renderer/src/components/chat/commands.ts` | 6: isComposerCommand, matchCommands, parseCommand, SLASH_COMMANDS, ComposerCommand, SlashCommand |
| `renderer/src/components/chat/composer-commands.ts` | 2: runComposerCommand, CommandContext |
| `renderer/src/components/chat/composer-error.tsx` | 1: ComposerError |
| `renderer/src/components/chat/composer-hint.tsx` | 1: ComposerHint |
| `renderer/src/components/chat/composer.tsx` | 1: Composer |
| `renderer/src/components/chat/linked-session.tsx` | 1: LinkedSession |
| `renderer/src/components/chat/mention-menu.tsx` | 1: MentionMenu |
| `renderer/src/components/chat/mention.ts` | 8: inlineToken, mentionToken, applyToken, applyMention, matchMentions, matchSessions, InlineToken, MentionToken |
| `renderer/src/components/chat/roster-edits.ts` | 4: rosterOf, withSpendMode, withModel, withoutParticipant |
| `renderer/src/components/chat/session-candidates.ts` | 6: sessionHandle, addressedMessage, resolveSubmission, sessionCandidates, SessionCandidate, Submission |
| `renderer/src/components/chat/session-config-panel.tsx` | 1: SessionConfigPanel |
| `renderer/src/components/chat/session-handoff.ts` | 9: matchHandoff, handoffBrief, planHandoff, startHandoff, handoffFromComposer, HandoffRequest, HandoffResult, HandoffPlan, … (9) |
| `renderer/src/components/chat/turn-speaker.ts` | 3: turnSpeaker, TurnSpeaker, TurnSpeakerContext |
| `renderer/src/components/chat/turn-view.tsx` | 1: TurnView |
| `renderer/src/components/chat/use-composer-commands.ts` | 1: useComposerCommands |
| `renderer/src/components/chat/use-mentions.ts` | 3: useMentions, Completion, Mentions |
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
| `renderer/src/components/projects/project-group.tsx` | 1: ProjectGroup |
| `renderer/src/components/projects/project-groups.ts` | 3: groupProjectSessions, ProjectGroupItem, ProjectGroupInput |
| `renderer/src/components/projects/projects-view.tsx` | 1: ProjectsView |
| `renderer/src/components/settings/agent-settings.tsx` | 2: AgentSettings, AgentSection |
| `renderer/src/components/settings/avatar-packs-settings.tsx` | 1: AvatarPacksSettings |
| `renderer/src/components/settings/confirm-dialog.tsx` | 1: ConfirmDialog |
| `renderer/src/components/settings/detail-section.tsx` | 1: SettingsDetailSection |
| `renderer/src/components/settings/general-settings.tsx` | 1: GeneralSettings |
| `renderer/src/components/settings/module-dialog.tsx` | 1: ModuleDialog |
| `renderer/src/components/settings/modules-settings.tsx` | 1: ModulesSettings |
| `renderer/src/components/settings/panel-flow.tsx` | 2: PanelFlow, DetailHeader |
| `renderer/src/components/settings/project-browser.tsx` | 1: ProjectBrowser |
| `renderer/src/components/settings/project-create-dialog.tsx` | 1: ProjectCreateDialog |
| `renderer/src/components/settings/project-editor.tsx` | 2: ProjectEditor, ProjectPatch |
| `renderer/src/components/settings/projects-settings.tsx` | 1: ProjectsSettings |
| `renderer/src/components/settings/role-browser.tsx` | 1: RoleBrowser |
| `renderer/src/components/settings/role-create-dialog.tsx` | 1: RoleCreateDialog |
| `renderer/src/components/settings/role-editor.tsx` | 2: RoleEditor, RolePatch |
| `renderer/src/components/settings/role-filter.ts` | 2: filterRoles, RoleKind |
| `renderer/src/components/settings/role-icon.ts` | 1: roleIcon |
| `renderer/src/components/settings/roles-settings.tsx` | 1: RolesSettings |
| `renderer/src/components/settings/settings-cards.tsx` | 3: CardGrid, SettingsCard, AddCard |
| `renderer/src/components/settings/settings-nav.tsx` | 1: SettingsNav |
| `renderer/src/components/settings/settings-pane.tsx` | 1: SettingsPane |
| `renderer/src/components/settings/team-browser.tsx` | 1: TeamBrowser |
| `renderer/src/components/settings/team-editor.tsx` | 2: TeamEditor, TeamPatch |
| `renderer/src/components/settings/teams-settings.tsx` | 1: TeamsSettings |
| `renderer/src/components/settings/use-panel-flow.ts` | 1: usePanelFlow |
| `renderer/src/components/shell/agent-avatar.tsx` | 2: AgentAvatar, OPEN_CODE_COLOR |
| `renderer/src/components/shell/agent-picker.tsx` | 1: AgentPicker |
| `renderer/src/components/shell/agent-preset-picker.tsx` | 1: AgentPresetPicker |
| `renderer/src/components/shell/agents-view.tsx` | 1: AgentsView |
| `renderer/src/components/shell/app-sidebar.tsx` | 1: AppSidebar |
| `renderer/src/components/shell/chat-candidates.ts` | 2: chatCandidates, ChatCandidate |
| `renderer/src/components/shell/chat-participant-picker.tsx` | 6: ParticipantRow, RosterHeading, RosterTable, RosterParticipantRow, ChatParticipantPicker, ROSTER_GRID |
| `renderer/src/components/shell/chat-workspace.tsx` | 1: ChatWorkspace |

… and 78 more module(s) — grep the full index.

> Capped at 120 modules so it can be loaded into every session; the full index is the source of truth.

> 19 user-facing surface(s) (+5 primitive(s)) are catalogued in [SURFACES.md](SURFACES.md) — one surface per capability; find one before adding one (`check-surfaces.mjs --find "<job>"`).
