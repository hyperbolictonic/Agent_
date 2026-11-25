# Component Index — digest

<!-- generated: run `node scripts/anti-slop/generate-component-index.mjs` to regenerate -->

55 modules, 99 exports under `src/`. Full "When to use" descriptions live in [docs/COMPONENT_INDEX.md](COMPONENT_INDEX.md) — grep it by concept before creating a component, hook, or utility (see `reuse-before-create`).

| Module                                                    | Exports                                                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main/bots/registry.ts`                                   | 1: BotRegistry                                                                                                                                    |
| `main/bots/workspace.ts`                                  | 1: scaffoldWorkspace                                                                                                                              |
| `main/composition.ts`                                     | 2: createServices, Services                                                                                                                       |
| `main/computer/provider.ts`                               | 3: FileCapability, ComputerCapabilities, ComputerProvider                                                                                         |
| `main/computer/workspace-provider.ts`                     | 1: WorkspaceProvider                                                                                                                              |
| `main/ipc/handlers/app.ts`                                | 1: registerAppHandlers                                                                                                                            |
| `main/ipc/handlers/permissions.ts`                        | 1: registerPermissionHandlers                                                                                                                     |
| `main/ipc/handlers/sessions.ts`                           | 1: registerSessionHandlers                                                                                                                        |
| `main/ipc/handlers/workspace.ts`                          | 1: registerWorkspaceHandlers                                                                                                                      |
| `main/ipc/require-bot.ts`                                 | 1: requireBot                                                                                                                                     |
| `main/ipc/router.ts`                                      | 1: registerIpc                                                                                                                                    |
| `main/opencode/adapter/catalog.ts`                        | 1: OpenCodeCatalog                                                                                                                                |
| `main/opencode/adapter/connection.ts`                     | 2: OpenCodeConnection, Client                                                                                                                     |
| `main/opencode/adapter/events.ts`                         | 1: OpenCodeEvents                                                                                                                                 |
| `main/opencode/adapter/index.ts`                          | 1: createOpenCodeAdapter                                                                                                                          |
| `main/opencode/adapter/permissions.ts`                    | 1: OpenCodePermissions                                                                                                                            |
| `main/opencode/adapter/sessions.ts`                       | 1: OpenCodeSessions                                                                                                                               |
| `main/opencode/normalize/content.ts`                      | 1: textFromContent                                                                                                                                |
| `main/opencode/normalize/event.ts`                        | 1: normalizeEvent                                                                                                                                 |
| `main/opencode/normalize/session.ts`                      | 5: toSessionSummary, toModelOption, toAgentOption, toApprovalPart, toChatTurns                                                                    |
| `main/opencode/normalize/types.ts`                        | 7: RawEvent, RawSessionInfo, RawToolState, RawAssistantContent, RawUserMessage, RawAssistantMessage, RawMessage                                   |
| `main/opencode/port.ts`                                   | 2: CreateSessionRequest, OpenCodePort                                                                                                             |
| `main/opencode/supervisor.ts`                             | 1: OpenCodeSupervisor                                                                                                                             |
| `main/storage/json-store.ts`                              | 1: JsonStore                                                                                                                                      |
| `renderer/src/App.tsx`                                    | 1: App                                                                                                                                            |
| `renderer/src/components/activity/activity-list.tsx`      | 1: ActivityList                                                                                                                                   |
| `renderer/src/components/activity/activity-pane.tsx`      | 1: ActivityPane                                                                                                                                   |
| `renderer/src/components/activity/files-list.tsx`         | 1: FilesList                                                                                                                                      |
| `renderer/src/components/chat/approval-card.tsx`          | 1: ApprovalCard                                                                                                                                   |
| `renderer/src/components/chat/chat-pane.tsx`              | 1: ChatPane                                                                                                                                       |
| `renderer/src/components/chat/composer-error.tsx`         | 1: ComposerError                                                                                                                                  |
| `renderer/src/components/chat/composer.tsx`               | 1: Composer                                                                                                                                       |
| `renderer/src/components/chat/turn-view.tsx`              | 1: TurnView                                                                                                                                       |
| `renderer/src/components/shell/agent-picker.tsx`          | 1: AgentPicker                                                                                                                                    |
| `renderer/src/components/shell/app-sidebar.tsx`           | 1: AppSidebar                                                                                                                                     |
| `renderer/src/components/shell/connection-badge.tsx`      | 1: ConnectionBadge                                                                                                                                |
| `renderer/src/components/shell/model-picker.tsx`          | 1: ModelPicker                                                                                                                                    |
| `renderer/src/components/shell/select-field.tsx`          | 2: SelectField, SelectOption                                                                                                                      |
| `renderer/src/components/shell/session-actions.tsx`       | 1: SessionActions                                                                                                                                 |
| `renderer/src/components/shell/session-delete-dialog.tsx` | 1: SessionDeleteDialog                                                                                                                            |
| `renderer/src/components/shell/session-rename-dialog.tsx` | 1: SessionRenameDialog                                                                                                                            |
| `renderer/src/components/shell/top-bar.tsx`               | 1: TopBar                                                                                                                                         |
| `renderer/src/stores/app-store.ts`                        | 1: useAppStore                                                                                                                                    |
| `renderer/src/stores/event-reducer.ts`                    | 3: applyEvent, RunState, ReducerState                                                                                                             |
| `shared/api.ts`                                           | 1: DesktopApi                                                                                                                                     |
| `shared/contracts.ts`                                     | 18: modelRefSchema, createBotSchema, createSessionSchema, sessionIDSchema, botIDSchema, workspaceListSchema, promptSchema, setModelSchema, … (18) |
| `shared/events.ts`                                        | 2: ToolUpdate, AppEvent                                                                                                                           |
| `shared/types.ts`                                         | 16: ConnectionStatus, ServerStatus, ModelRef, ModelOption, AgentOption, Bot, SessionSummary, TextPart, … (16)                                     |

> Capped at 120 modules so it can be loaded into every session; the full index is the source of truth.
