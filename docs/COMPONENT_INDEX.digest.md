# Component Index — digest

<!-- generated: run `node scripts/anti-slop/generate-component-index.mjs` to regenerate -->

502 modules, 1283 exports under `src/`. Full "When to use" descriptions live in [docs/COMPONENT_INDEX.md](COMPONENT_INDEX.md) — grep it by concept before creating a component, hook, or utility (see `reuse-before-create`).

| Module | Exports |
|---|---|
| `main/background.ts` | 2: BackgroundService, BackgroundHooks |
| `main/bots/registry.ts` | 2: BotRegistry, BotPatch |
| `main/bots/workspace.ts` | 4: buildAgentsDocument, scaffoldWorkspace, upsertImagesRule, writeAgentsDocument |
| `main/chats/adopt.ts` | 2: adoptIntoEmptyProject, AdoptDeps |
| `main/chats/convert.ts` | 2: convertSession, ConvertDeps |
| `main/chats/participants.ts` | 1: resolveParticipants |
| `main/chats/project-session.ts` | 4: projectTeams, resolveProjectPool, teamParticipants, requireTeam |
| `main/chats/registry.ts` | 5: chatHandle, buildChatDocument, buildParticipantAgent, ChatRegistry, ResolvedParticipant |
| `main/chats/runner.ts` | 1: ChatRunner |
| `main/chats/store.ts` | 1: ChatStore |
| `main/composition.ts` | 2: createServices, Services |
| `main/computer/contained.ts` | 1: insideRoot |
| `main/computer/provider.ts` | 4: FileCapability, OsFileApi, ComputerCapabilities, ComputerProvider |
| `main/computer/workspace-provider.ts` | 1: WorkspaceProvider |
| `main/context-menu.ts` | 1: installContextMenu |
| `main/credentials/safe-storage.ts` | 1: SafeStorageCipher |
| `main/credentials/store.ts` | 2: CredentialStore, SecretCipher |
| `main/git/status.ts` | 1: parseChanges |
| `main/ipc/handlers/app.ts` | 1: registerAppHandlers |
| `main/ipc/handlers/chats.ts` | 1: registerChatHandlers |
| `main/ipc/handlers/credentials.ts` | 1: registerCredentialHandlers |
| `main/ipc/handlers/git.ts` | 1: registerGitHandlers |
| `main/ipc/handlers/mcp.ts` | 1: registerMcpHandlers |
| `main/ipc/handlers/permissions.ts` | 1: registerPermissionHandlers |
| `main/ipc/handlers/projects.ts` | 1: registerProjectHandlers |
| `main/ipc/handlers/roles.ts` | 1: registerRoleHandlers |
| `main/ipc/handlers/schedules.ts` | 1: registerScheduleHandlers |
| `main/ipc/handlers/sessions.ts` | 1: registerSessionHandlers |
| `main/ipc/handlers/settings.ts` | 1: registerSettingsHandlers |
| `main/ipc/handlers/teams.ts` | 1: registerTeamHandlers |
| `main/ipc/handlers/terminal.ts` | 1: registerTerminalHandlers |
| `main/ipc/handlers/tools.ts` | 1: registerToolHandlers |
| `main/ipc/handlers/workspace.ts` | 1: registerWorkspaceHandlers |
| `main/ipc/require-bot.ts` | 1: requireBot |
| `main/ipc/router.ts` | 1: registerIpc |
| `main/mcp/bridge.ts` | 3: enabledMcpRows, McpBridge, McpLookupRow |
| `main/mcp/broker/broker.ts` | 3: McpBroker, BrokerServer, BrokerDeps |
| `main/mcp/broker/loopback.ts` | 4: openLoopback, createState, Loopback, LoopbackOptions |
| `main/mcp/broker/pkce.ts` | 12: createPkce, challengeOf, authorizeUrl, exchangeCode, refreshTokens, GOOGLE_OAUTH, TokenRequestError, BrokerTokens, … (12) |
| `main/mcp/broker/proxy-key.ts` | 1: loadProxyKey |
| `main/mcp/broker/proxy.ts` | 4: PROXY_KEY_HEADER, BrokerProxy, ProxyRoute, ProxyDeps |
| `main/mcp/broker/refresh-store.ts` | 2: RefreshTokenStore, RefreshCipher |
| `main/mcp/broker/service.ts` | 9: brokerRoutes, secretForClient, ensureTray, GOOGLE_PRESET_ID, GOOGLE_CREDENTIAL_ID, BROKER_PROXY_PORT, McpBrokerService, BrokerStatus, … (9) |
| `main/mcp/broker/token-cache.ts` | 1: TokenCache |
| `main/mcp/discovery-service.ts` | 1: McpDiscovery |
| `main/mcp/discovery.ts` | 2: parseOpenCodeServers, discoverOpenCodeServers |
| `main/mcp/materialize.ts` | 3: writeMcpConfig, BrokeredRoute, BrokeredResolve |
| `main/mcp/materializer.ts` | 1: McpMaterializer |
| `main/mcp/oauth.ts` | 5: credentialEnvFor, oauthBlock, envRequirements, presetEnvRequirements, oauthServiceEnv |
| `main/mcp/registry.ts` | 1: McpRegistry |
| `main/opencode/adapter/auth.ts` | 1: OpenCodeAuth |
| `main/opencode/adapter/catalog.ts` | 1: OpenCodeCatalog |
| `main/opencode/adapter/compact.ts` | 1: compactSession |
| `main/opencode/adapter/compaction-state.ts` | 1: compactionState |
| `main/opencode/adapter/connection.ts` | 2: OpenCodeConnection, Client |
| `main/opencode/adapter/diff.ts` | 1: sessionDiff |
| `main/opencode/adapter/directory-bridge.ts` | 2: withMcpBridges, DirectoryBridge |
| `main/opencode/adapter/events.ts` | 1: OpenCodeEvents |
| `main/opencode/adapter/fork.ts` | 1: forkSession |
| `main/opencode/adapter/inbox.ts` | 3: inbox, compactionPending, clearInbox |
| `main/opencode/adapter/index.ts` | 1: createOpenCodeAdapter |
| `main/opencode/adapter/instructions.ts` | 1: setInstruction |
| `main/opencode/adapter/mcp.ts` | 1: clientMcp |
| `main/opencode/adapter/move.ts` | 1: moveSession |
| `main/opencode/adapter/permissions.ts` | 1: OpenCodePermissions |
| `main/opencode/adapter/ready-socket.ts` | 3: readySocket, readyWhenListed, ReadySocket |
| `main/opencode/adapter/sessions.ts` | 2: sessionDirectory, OpenCodeSessions |
| `main/opencode/adapter/wait.ts` | 1: waitSession |
| `main/opencode/normalize/content.ts` | 2: textFromContent, imagesFromContent |
| `main/opencode/normalize/event.ts` | 1: normalizeEvent |
| `main/opencode/normalize/session.ts` | 5: toSessionSummary, toModelOption, toAgentOption, toApprovalPart, toChatTurns |
| `main/opencode/normalize/types.ts` | 7: RawEvent, RawSessionInfo, RawToolState, RawAssistantContent, RawUserMessage, RawAssistantMessage, RawMessage |
| `main/opencode/port.ts` | 4: CompactionState, ClientMcpHandle, CreateSessionRequest, OpenCodePort |
| `main/opencode/supervisor.ts` | 1: OpenCodeSupervisor |
| `main/projects/config.ts` | 6: teamInstruction, rosterInstruction, removeProjectConfig, applyManagedBlock, writeProjectConfig, writeManagedAgents |
| `main/projects/handoff.ts` | 1: writeHandoffBrief |
| `main/projects/registry.ts` | 3: requireProjectFolder, ProjectRegistry, ProjectPatch |
| `main/roles/registry.ts` | 2: RoleRegistry, RolePatch |
| `main/schedules/bridge-tools.ts` | 2: buildScheduleTools, ScheduleProposePort |
| `main/schedules/bridge.ts` | 1: ScheduleBridge |
| `main/schedules/cron.ts` | 3: assertCron, nextRunAfter, nextRunFromNow |
| `main/schedules/estimate.ts` | 3: countRunsInMonth, modelCost, ScheduleEstimator |
| `main/schedules/log.ts` | 2: ScheduleLog, RunStart |
| `main/schedules/proposals-store.ts` | 1: ScheduleProposalStore |
| `main/schedules/proposals.ts` | 7: ScheduleProposalService, ProposalAgents, ProposalProjects, ProposalTool, ProposalTools, ProposalSessionAgent, CreateSchedule |
| `main/schedules/registry.ts` | 3: ScheduleRegistry, SchedulePatch, ScheduleStore |
| `main/schedules/report-sinks.ts` | 2: reportTarget, reportSinks |
| `main/schedules/runner.ts` | 4: ScheduleRunner, ScheduleRunResult, RunRead, ScheduleRunnerPort |
| `main/schedules/service.ts` | 1: SchedulerService |
| `main/schedules/session-agent.ts` | 2: SessionAgentResolver, SessionAgentSources |
| `main/schedules/session-policy.ts` | 1: startsFresh |
| `main/schedules/ticker.ts` | 1: SchedulerTicker |
| `main/schedules/tool-runner.ts` | 5: toolRunStatus, ScheduleToolRunner, ToolboxRunPort, ToolRunOutcome, ScheduleToolRunnerPort |
| `main/schedules/tool-tick.ts` | 2: runToolSchedule, ToolTickDeps |
| `main/schedules/usage.ts` | 1: sumUsage |
| `main/schedules/watcher.ts` | 3: RunWatcher, RunOutcome, RunWaitResult |
| `main/sessions/fork-service.ts` | 1: ForkService |
| `main/sessions/forks.ts` | 1: SessionForkStore |
| `main/sessions/owned.ts` | 3: sessionDirectories, listSessions, SessionWorkspace |
| `main/settings.ts` | 1: SettingsService |
| `main/storage/json-store.ts` | 1: JsonStore |
| `main/storage/sqlite.ts` | 1: openDatabase |
| `main/teams/registry.ts` | 2: TeamRegistry, TeamPatch |
| `main/terminal/activity.ts` | 1: broadcastTerminalActivity |
| `main/terminal/io.ts` | 1: TerminalIO |
| `main/terminal/preview.ts` | 1: previewTail |
| `main/terminal/runtime.ts` | 2: createTerminal, TerminalRuntime |
| `main/terminal/session.ts` | 1: TerminalSession |
| `main/terminal/shell.ts` | 6: clamp, defaultShell, shellTitle, nextTitle, shellEnv, appendBuffer |
| `main/terminal/tabs.ts` | 1: TerminalTabs |
| `main/terminal/workspace.ts` | 2: workspaceFor, TerminalServices |
| `main/tools/bridge-args.ts` | 6: readString, readOptionalString, readOptionalInteger, readOptionalEnum, readOptionalObject, BridgeArgs |
| `main/tools/bridge-format.ts` | 9: searchPayload, checkPayload, proposePayload, describePayload, runPayload, messageOf, text, fail, … (9) |
| `main/tools/bridge-tools.ts` | 2: buildBridgeTools, BridgeToolbox |
| `main/tools/bridge.ts` | 1: ToolboxBridge |
| `main/tools/catalog.ts` | 3: ToolCatalog, ToolDecisionRecord, ToolDecisionInput |
| `main/tools/check.ts` | 1: checkTool |
| `main/tools/exec.ts` | 3: scriptInvocation, ScriptInvocation, CommandProbe |
| `main/tools/manifest.ts` | 9: hashCode, assertToolID, assertEntry, runtimeForEntry, assertEntryRuntime, toolPaths, isToolManifest, toSummary, … (9) |
| `main/tools/proposals.ts` | 1: ToolProposals |

… and 365 more module(s) — grep the full index.

> Capped at 120 modules so it can be loaded into every session; the full index is the source of truth.

> 31 user-facing surface(s) (+27 primitive(s)) are catalogued in [SURFACES.md](SURFACES.md) — one surface per capability; find one before adding one (`check-surfaces.mjs --find "<job>"`).
