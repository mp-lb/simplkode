# Providers

A provider is one agent harness (Claude Code, Codex, OpenCode or Antigravity) or a quick chat model API (OpenAI, Anthropic or OpenRouter). Each lives in its own package and implements one contract. The server registers the providers and runs the plumbing they share; the engine reaches them only through the contract. The decisions providers follow are in [sessions-interface.md](../sessions-interface.md#decisions).

| Provider    | Package                         | Doc                              | Status                                      |
| ----------- | ------------------------------- | -------------------------------- | ------------------------------------------- |
| Claude      | `packages/provider-claude`      | [claude.md](claude.md)           | Priority. Verified end to end in simplkode. |
| Codex       | `packages/provider-codex`       | [codex.md](codex.md)             | Re-ported; not yet run for real.            |
| OpenCode    | `packages/provider-opencode`    | [opencode.md](opencode.md)       | Ported; not yet run for real.               |
| Antigravity | `packages/provider-antigravity` | [antigravity.md](antigravity.md) | Ported; not yet run for real.               |
| Quick chats | `packages/provider-quickchat`   | [quickchat.md](quickchat.md)     | New; OpenAI, Anthropic and OpenRouter.      |

Each provider is an agent or a quick chat: the sessions `Provider` says which in `kind` (`"agent"` or `"quick_chat"`, set in `apps/server/src/sessions/translate/toProvider.ts`). A quick chat has no tools, folders or repos, and its sessions get their history from the engine on each turn (`wantsConversationHistory`).

Keep each doc current when its adapter changes, and record a new quirk when you work around one.

## The contract

The contract lives in `packages/provider-core/src/server`. Its root is `driver.ts`, which lists the pieces at the top.

- **The driver** (`ProviderDriver`, `driver.ts`): a driver kind, display metadata, its settings schema and defaults, and `create`, which builds one configured instance. It may also read usage from the CLI's own records (`usage`, `usage.ts`).
- **The instance** (`ProviderInstance`, `driver.ts`): one configured provider.
  - `snapshot` (`ManagedServerProvider`, `snapshot.ts`): status, sign-in state, models and their options, the CLI version and update advice, and usage limits. `snapshotForCwd` and `runtimeModeLimitsForCwd` give the same for one folder, such as its skills and the access levels it allows.
  - `orchestrationAdapter`: the adapter the engine runs turns through (below).
  - `auth` (`auth.ts`): signing in and out, where the provider can do it in the app.
  - `afterUpdate`, `invalidateCaches` and `refreshModels`: what the server calls after updating the CLI or when settings change. Installing and updating a CLI is otherwise the snapshot's maintenance advice (`maintenance.ts`, `maintenanceResolver.ts`) and, for Antigravity, its own installation service.
  - `consumeResetCredit`: spends a usage-limit reset (Claude only).
  - `textGeneration` (`textGeneration.ts`): one-off model calls, such as the organizer's. Antigravity refuses them (see [its page](antigravity.md#used-only-as-a-coding-agent)).
- **The adapter** (`ProviderAdapter`, `ProviderAdapter.ts`): `getCapabilities`, `planSelectionTransition` and `openSession`, which returns a session runtime. The runtime streams `ProviderAdapterEvent`s (threads, turns, items, messages, subagents, requests, plans, terminals) and takes the engine's calls: ensure and resume threads, start, steer, interrupt and compact turns, answer requests, roll back, and the optional extras (stop a task or subagent, apply a model or title live, inject history, background-work probes).
- **Capabilities** (`ProviderCapabilities`, in contracts): what the adapter can do, read by the engine before it relies on it: subagents, native goals (`turns.supportsNativeGoals`), rollback, steering, approvals and MCP tools. Access levels are the runtime modes a snapshot offers. File restore isn't part of the contract yet; Claude's file checkpoints are the planned source ([Undo comes from the harness](../sessions-interface.md#undo-comes-from-the-harness-not-from-git)).
- **Agent tools**: the engine gives each provider session a credential for simplkode's tool server (`McpProviderSessions.ts`, `mcpSession.ts`), and adapters that can register MCP servers add it as `simplkode`, with shared guidance from [agent-context.md](../../../packages/provider-core/src/server/agent-context.md). Edit that file for instructions that apply to every agent. The desktop and CLI bundle it at build time. Keep it within Codex’s 4,000-byte limit.
- **The host** (`ProviderHost`, `ProviderHost.ts`): what the server gives providers: its folders, the app version, settings, the background-work policy, attachment paths and extracted document text, a credential store, and version compatibility from the model manifest.

provider-core also holds what several providers share: the bundled model manifest and catalog (`modelManifest.ts`, `ModelCatalog.ts`), compatibility policies, subagent projection, failure classification, attachment prompts, runtime instructions, process helpers (`processRunner.ts`, `SpawnWorker.ts`, `ProviderProcesses.ts`, `processGroup.ts`), the installation gate, the reset credit coordinator and which events are worth logging (`providerEventLogPolicy.ts`).

## Layout

Every provider package has the same shape, which follows T3 Code's own provider packages:

```
packages/provider-<name>/
  src/server.ts              what the server wires: the driver, plus any shared service it provides
  src/server/driver.ts       the ProviderDriver
  src/server/adapter.ts      the ProviderAdapter (the big ones have adapter/ beside it)
  src/server/status.ts       status probes and the snapshot
  src/server/textGeneration.ts   one-off model calls, where the provider allows them
  src/server/usage.ts        usage read from the CLI's records
  src/server/usageLimits.ts, auth.ts, skills.ts   where the provider has them
```

Provider-specific files keep their names beside these, such as `ClaudeHome.ts`, `OpenCodeRuntime.ts`, `CodexHomeLayout.ts` or `AntigravityInstallation.ts`. Codex's adapter stays one file, close to upstream, and builds on `packages/effect-codex-app-server` (the app-server protocol). OpenCode has a second adapter for OpenCode 2.x in `src/server/v2/`. Antigravity's ACP helpers are in `src/server/acp/`, and it builds on the shared ACP packages: `packages/provider-acp` (the generic ACP adapter and session runtime) and `packages/effect-acp` (the protocol).

Providers import only from provider-core, contracts, shared and the ACP packages, never from `apps/server`. `pnpm lint`'s module dependency check enforces it, since no provider declares the server as a dependency.

### Adapter layout

The big adapters were single files of thousands of lines in T3 Code. Here each is split by concern the same way, so every provider looks alike:

```
src/server/adapter.ts            builds the ProviderAdapter and chains the session factories
src/server/adapter/              helpers by concern: constants, capabilities, errors, session
                                 state types, tools, approvals, subagents and the like
src/server/adapter/adapterContext.ts   what every session of one adapter shares
src/server/adapter/session/      the factories openSession chains to build one session
```

`openSession` is a chain: the first factories make the session's records (`state.ts`), and each later factory takes what the earlier ones made (`ctx`) and returns its own functions. The last one, `runtime.ts`, returns the session runtime the engine drives. The order is the one the original closure ran in: anything that runs while the session is built (effects, assignments, calls) keeps its place, and a factory only uses what earlier factories made. Variables that several factories reassign are `{ value }` cells (`providerSessionCell.value`); variables only one factory touches stay plain `let`s inside it.

- **Claude** (`packages/provider-claude`): `adapter/` holds the SDK query runner, its types and options, launch arguments and settings files, the protocol log, the process tree, history and rollback, access and permission modes (`runtimePolicy.ts`), MCP, attachments, tools and tool results, messages, goals, tasks, subagents, background tasks, approvals, turn results and routing, token usage, errors and constants. `adapter/session/` holds state, events, retries and watchdogs, background tasks and wakes, tool calls, subagents, the Workflow tool, approvals, assistant text, turns, the SDK message handler (`sdkMessageFrame.ts`, a short dispatcher whose steps live in `sdkMessageFrame/`: prompt suggestions, rate limits, frames no turn owns, unanswered requests, stream events, assistant snapshots and usage, compaction, notices, API retries, task starts, progress and notifications, tool uses and results, the task list, replies and results), the query, starting, steering and stopping turns, and the runtime.
- **ACP** (`packages/provider-acp`, the generic adapter Antigravity configures with a flavor): `adapter/` holds the flavor contract (`flavor.ts`), options, capabilities, constants, errors, prompts, token usage, threads, tools and tool results, approvals, session state types, wakes and subagents. `adapter/session/` holds the session's ids, terminals and state, configuration, runtime generations (`transport.ts`), background tasks and work, events, assistant text, subagents and their transcripts, native child sessions, tool calls, plans, loaded history, wakes, the agent's own terminals and requests, idle work, ACP session updates (`updates.ts`), approvals, subagents that outlive their turn (`carryover.ts`), the runtime process and its handlers, opening the session, turns and their deferred finalize, prompt inactivity, attachments, starting and steering turns, and the runtime.
- **ACP's session runtime** (`AcpSessionRuntime.ts`, the agent process and ACP client one adapter session drives) follows the same idea: `AcpSessionRuntime/` holds its options, process containment (`linuxCgroup.ts`, `posixProcessTree.ts`, `windowsProcessTree.ts`), session update handling, config options and auth, and the factories `make` chains (state, requests, spawning, the process group, the ACP client, configuration, session load, startup and prompts); the file keeps the service and the object `make` returns. `runtimeModel.ts` keeps the session update parser, with the rest of the model in `runtimeModel/` (tool calls, their output and update coalescing, terminals, content, session setup and modes, plans, permissions, MCP tool identities, unread tool calls and load replay).
- **OpenCode 1** (`packages/provider-opencode/src/server`): `adapter/` holds capabilities, constants, errors, message ids, options, session state types, token usage, prompt admission, the protocol log, field readers, permission rules, tools and threads. `adapter/session/` holds the session's connection to its server and its state, events, requests, subagents, aborting native sessions, turn items, turns, prompt admission, OpenCode's message events, wakes, routing events, following the event stream, native sessions (`threads.ts`), starting turns, and the runtime.
- **OpenCode 2** (`packages/provider-opencode/src/server/v2`): `adapter/` holds capabilities, constants, errors, the native goal and to-do schemas, session state types, permission rules, approvals, small field readers (`fields.ts`), turns, models and connection recovery. `adapter/session/` holds state, threads, goals, models, turn items, tools, turns and finishing them, permissions, subagents, shells, requests and approvals, wakes, settling idle threads, OpenCode's events, native session history, prompts, starting turns, running wakes and stopping background work (`background.ts`), following the server (`connection.ts`), and the runtime.

## What the server does

`apps/server/src/provider` holds the generic plumbing:

- `builtInDrivers.ts` registers the drivers: the four agents and the three quick chats. `ProviderInstanceRegistry.ts` and `ProviderInstanceRegistryHydration.ts` build their instances from settings.
- `ProviderRegistry.ts` keeps status snapshots fresh, runs updates and applies version compatibility. `ModelManifest.ts` fetches newer model manifests and checks them, including Claude's adapter metadata.
- `ProviderAuthService.ts` routes sign-in to each instance's auth controller. `ProviderCredentialStore.ts` keeps credentials.
- `ProviderHostLive.ts` implements `ProviderHost`. `DocumentText.ts` and `documentTextWorker.ts` extract document text, which providers read through the host.
- `EventNdjsonLogger.ts` writes provider event logs; `providerStatusCache.ts` caches snapshots between runs.

The engine (`apps/server/src/engine`) reaches an instance's adapter through `ProviderAdapterRegistry.ts` and nothing else.

A few places still know about one provider, by name rather than by import: the engine lists the Claude error tags that mean a turn was refused before its prompt, and the delegation tools and provider process tracking use the shared ACP packages directly.

## Tests

Each package's tests run with `pnpm --filter @mp-lb/simplkode-provider-<name> test`. Tests that need the server's real host, registry or engine stay in the server: Claude's replay testkit (`engine/testkit/ClaudeAdapter.testkit.ts`), which replays recorded transcripts through the real engine, and Antigravity's driver, status and installation tests in `apps/server/src/provider/`.
