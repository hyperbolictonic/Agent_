# Component Index

<!-- generated: run `node scripts/anti-slop/generate-component-index.mjs` to regenerate -->

Inventory of shared layouts, components, hooks, services, and utilities under `src/`. 55 files, 99 exports.

> Rule of use: before creating any new component, hook, or utility, check this file first (see the `reuse-before-create` skill). When you add a shared abstraction, rerun the generator and fill in the "When to use" column.

## Components (19)

| File                                                      | Export                  | When to use                                                    |
| --------------------------------------------------------- | ----------------------- | -------------------------------------------------------------- |
| `renderer/src/App.tsx`                                    | `App`                   | Render the application shell.                                  |
| `renderer/src/components/activity/activity-list.tsx`      | `ActivityList`          | Show the active session's tool calls in the activity tab.      |
| `renderer/src/components/activity/activity-pane.tsx`      | `ActivityPane`          | Host the activity and workspace tabs beside the chat.          |
| `renderer/src/components/activity/files-list.tsx`         | `FilesList`             | List the active bot's workspace files without exposing writes. |
| `renderer/src/components/chat/approval-card.tsx`          | `ApprovalCard`          | Ask the user to allow or deny a tool before it runs.           |
| `renderer/src/components/chat/chat-pane.tsx`              | `ChatPane`              | Render the active session's turns and the composer.            |
| `renderer/src/components/chat/composer-error.tsx`         | `ComposerError`         | Show the last prompt error above the composer.                 |
| `renderer/src/components/chat/composer.tsx`               | `Composer`              | Capture a prompt and submit it to the active session.          |
| `renderer/src/components/chat/turn-view.tsx`              | `TurnView`              | Render one chat turn, including text, reasoning, and tools.    |
| `renderer/src/components/shell/agent-picker.tsx`          | `AgentPicker`           | Change the active session's agent.                             |
| `renderer/src/components/shell/app-sidebar.tsx`           | `AppSidebar`            | Switch between sessions and open a new one.                    |
| `renderer/src/components/shell/connection-badge.tsx`      | `ConnectionBadge`       | Show whether the OpenCode service is connected.                |
| `renderer/src/components/shell/model-picker.tsx`          | `ModelPicker`           | Change the active session's model.                             |
| `renderer/src/components/shell/select-field.tsx`          | `SelectField`           | Render a compact native select used by the session controls.   |
| `renderer/src/components/shell/select-field.tsx`          | `SelectOption` _(type)_ | One option in a compact select control.                        |
| `renderer/src/components/shell/session-actions.tsx`       | `SessionActions`        | Offer rename and delete actions for a session.                 |
| `renderer/src/components/shell/session-delete-dialog.tsx` | `SessionDeleteDialog`   | Confirm and delete a session.                                  |
| `renderer/src/components/shell/session-rename-dialog.tsx` | `SessionRenameDialog`   | Edit a session's title in a dialog.                            |
| `renderer/src/components/shell/top-bar.tsx`               | `TopBar`                | Show the active bot and session with the run controls.         |

## Services (7)

| File                                   | Export                  | When to use                                                          |
| -------------------------------------- | ----------------------- | -------------------------------------------------------------------- |
| `main/opencode/adapter/catalog.ts`     | `OpenCodeCatalog`       | Read models and agents for a workspace from OpenCode.                |
| `main/opencode/adapter/connection.ts`  | `OpenCodeConnection`    | Discover or start the service and hold one authenticated client.     |
| `main/opencode/adapter/connection.ts`  | `Client` _(type)_       | The generated OpenCode client type shared by the adapters.           |
| `main/opencode/adapter/events.ts`      | `OpenCodeEvents`        | Turn the OpenCode SSE stream into normalized app events.             |
| `main/opencode/adapter/index.ts`       | `createOpenCodeAdapter` | Compose the OpenCode adapters into the port the supervisor consumes. |
| `main/opencode/adapter/permissions.ts` | `OpenCodePermissions`   | Answer pending tool-permission requests from the UI.                 |
| `main/opencode/adapter/sessions.ts`    | `OpenCodeSessions`      | Own session lifecycle, prompts, and model/agent switching.           |

## Types (54)

| File                                   | Export                          | When to use                                                              |
| -------------------------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| `main/composition.ts`                  | `createServices`                | Construct the main-process services once at app startup.                 |
| `main/composition.ts`                  | `Services` _(type)_             | The wired services that IPC and the supervisor depend on.                |
| `main/computer/provider.ts`            | `FileCapability` _(type)_       | Read-only file access exposed to the workspace pane.                     |
| `main/computer/provider.ts`            | `ComputerCapabilities` _(type)_ | Describe what a computer backend can currently do.                       |
| `main/computer/provider.ts`            | `ComputerProvider` _(type)_     | The seam for a bot computer; v1 implements the workspace only.           |
| `main/opencode/normalize/types.ts`     | `RawEvent` _(type)_             | The minimal event shape the normalizer reads from OpenCode.              |
| `main/opencode/normalize/types.ts`     | `RawSessionInfo` _(type)_       | The session fields the sidebar actually uses.                            |
| `main/opencode/normalize/types.ts`     | `RawToolState` _(type)_         | The tool-state fields shared by live events and persisted messages.      |
| `main/opencode/normalize/types.ts`     | `RawAssistantContent` _(type)_  | One assistant content block: text, reasoning, or tool.                   |
| `main/opencode/normalize/types.ts`     | `RawUserMessage` _(type)_       | A persisted user message.                                                |
| `main/opencode/normalize/types.ts`     | `RawAssistantMessage` _(type)_  | A persisted assistant message and its content blocks.                    |
| `main/opencode/normalize/types.ts`     | `RawMessage` _(type)_           | Any persisted message the normalizer may encounter.                      |
| `main/opencode/port.ts`                | `CreateSessionRequest` _(type)_ | What the app must provide to start a session.                            |
| `main/opencode/port.ts`                | `OpenCodePort` _(type)_         | The OpenCode surface the rest of main depends on; adapters implement it. |
| `renderer/src/stores/event-reducer.ts` | `applyEvent`                    | Pure reducer that applies one app event to chat state.                   |
| `renderer/src/stores/event-reducer.ts` | `RunState` _(type)_             | The run lifecycle shown for a session.                                   |
| `renderer/src/stores/event-reducer.ts` | `ReducerState` _(type)_         | The slice of state the event reducer owns.                               |
| `shared/api.ts`                        | `DesktopApi` _(type)_           | The narrow IPC surface exposed to the renderer as window.api.            |
| `shared/contracts.ts`                  | `modelRefSchema`                | Validate a provider/model reference at the IPC boundary.                 |
| `shared/contracts.ts`                  | `createBotSchema`               | Validate a new bot name.                                                 |
| `shared/contracts.ts`                  | `createSessionSchema`           | Validate a session creation request.                                     |
| `shared/contracts.ts`                  | `sessionIDSchema`               | Validate a session-scoped IPC input.                                     |
| `shared/contracts.ts`                  | `botIDSchema`                   | Validate a bot-scoped IPC input.                                         |
| `shared/contracts.ts`                  | `workspaceListSchema`           | Validate a workspace listing request.                                    |
| `shared/contracts.ts`                  | `promptSchema`                  | Validate a prompt before it reaches the agent.                           |
| `shared/contracts.ts`                  | `setModelSchema`                | Validate a session model switch.                                         |
| `shared/contracts.ts`                  | `setAgentSchema`                | Validate a session agent switch.                                         |
| `shared/contracts.ts`                  | `renameSessionSchema`           | Validate a session rename request.                                       |
| `shared/contracts.ts`                  | `permissionReplySchema`         | Validate an approval decision.                                           |
| `shared/contracts.ts`                  | `CreateBotInput` _(type)_       | Inferred input for creating a bot.                                       |
| `shared/contracts.ts`                  | `CreateSessionInput` _(type)_   | Inferred input for creating a session.                                   |
| `shared/contracts.ts`                  | `PromptInput` _(type)_          | Inferred input for sending a prompt.                                     |
| `shared/contracts.ts`                  | `SetModelInput` _(type)_        | Inferred input for switching a session model.                            |
| `shared/contracts.ts`                  | `SetAgentInput` _(type)_        | Inferred input for switching a session agent.                            |
| `shared/contracts.ts`                  | `RenameSessionInput` _(type)_   | Inferred input for renaming a session.                                   |
| `shared/contracts.ts`                  | `PermissionReplyInput` _(type)_ | Inferred input for replying to a permission request.                     |
| `shared/events.ts`                     | `ToolUpdate` _(type)_           | A partial tool update merged into an existing tool part.                 |
| `shared/events.ts`                     | `AppEvent` _(type)_             | The normalized event union the renderer consumes.                        |
| `shared/types.ts`                      | `ConnectionStatus` _(type)_     | Lifecycle of the OpenCode connection shown in the UI.                    |
| `shared/types.ts`                      | `ServerStatus` _(type)_         | Connection state plus the server identity when known.                    |
| `shared/types.ts`                      | `ModelRef` _(type)_             | A provider/model pair used by sessions and prompts.                      |
| `shared/types.ts`                      | `ModelOption` _(type)_          | A model as offered by the picker.                                        |
| `shared/types.ts`                      | `AgentOption` _(type)_          | An agent as offered by the picker.                                       |
| `shared/types.ts`                      | `Bot` _(type)_                  | A persisted bot with its workspace location.                             |
| `shared/types.ts`                      | `SessionSummary` _(type)_       | The session fields the sidebar and top bar need.                         |
| `shared/types.ts`                      | `TextPart` _(type)_             | Assistant text, streaming or complete.                                   |
| `shared/types.ts`                      | `ReasoningPart` _(type)_        | Assistant reasoning, collapsed in the transcript.                        |
| `shared/types.ts`                      | `ToolStatus` _(type)_           | The visible lifecycle of a tool call.                                    |
| `shared/types.ts`                      | `ToolPart` _(type)_             | One tool call in the transcript.                                         |
| `shared/types.ts`                      | `ApprovalPart` _(type)_         | One pending or answered permission request.                              |
| `shared/types.ts`                      | `Part` _(type)_                 | Any renderable piece of an assistant turn.                               |
| `shared/types.ts`                      | `ChatTurn` _(type)_             | One user or assistant turn in a session.                                 |
| `shared/types.ts`                      | `FileEntry` _(type)_            | One entry in the workspace file pane.                                    |
| `shared/types.ts`                      | `Bootstrap` _(type)_            | The initial payload the renderer needs to start.                         |

## Modules (19)

| File                                  | Export                       | When to use                                                         |
| ------------------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| `main/bots/registry.ts`               | `BotRegistry`                | Store and create bots, and keep every bot workspace scaffolded.     |
| `main/bots/workspace.ts`              | `scaffoldWorkspace`          | Create the files a new bot needs without overwriting user edits.    |
| `main/computer/workspace-provider.ts` | `WorkspaceProvider`          | Expose one bot workspace directory through the computer port.       |
| `main/ipc/handlers/app.ts`            | `registerAppHandlers`        | Register bootstrap and bot-creation handlers.                       |
| `main/ipc/handlers/permissions.ts`    | `registerPermissionHandlers` | Register permission listing and approval handlers.                  |
| `main/ipc/handlers/sessions.ts`       | `registerSessionHandlers`    | Register session lifecycle and prompt handlers.                     |
| `main/ipc/handlers/workspace.ts`      | `registerWorkspaceHandlers`  | Register read-only workspace listing handlers.                      |
| `main/ipc/require-bot.ts`             | `requireBot`                 | Resolve a bot by id, throwing when the id is unknown.               |
| `main/ipc/router.ts`                  | `registerIpc`                | Register every IPC handler group against the main-process services. |
| `main/opencode/normalize/content.ts`  | `textFromContent`            | Flatten OpenCode tool content into displayable text.                |
| `main/opencode/normalize/event.ts`    | `normalizeEvent`             | Map one OpenCode event to one app event, or null when irrelevant.   |
| `main/opencode/normalize/session.ts`  | `toSessionSummary`           | Project an OpenCode session into the sidebar summary shape.         |
| `main/opencode/normalize/session.ts`  | `toModelOption`              | Project an OpenCode model into the picker shape.                    |
| `main/opencode/normalize/session.ts`  | `toAgentOption`              | Project an OpenCode agent into the picker shape.                    |
| `main/opencode/normalize/session.ts`  | `toApprovalPart`             | Project a pending permission request into the approval card shape.  |
| `main/opencode/normalize/session.ts`  | `toChatTurns`                | Project persisted OpenCode messages into renderable chat turns.     |
| `main/opencode/supervisor.ts`         | `OpenCodeSupervisor`         | Own the event loop, reconnect with backoff, and broadcast status.   |
| `main/storage/json-store.ts`          | `JsonStore`                  | Small atomic JSON persistence for bots and settings.                |
| `renderer/src/stores/app-store.ts`    | `useAppStore`                | The renderer app store; select narrow slices from it.               |

## Manual Notes

(Add notes here; they are preserved when the index is regenerated.)
