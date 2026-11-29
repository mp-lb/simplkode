# Providers

A provider is one agent harness: Claude Code, OpenCode or Antigravity. Each lives in its own package and implements one contract. The server registers the providers and runs the plumbing they share; the engine reaches them only through the contract. The decisions providers follow are in [sessions-interface.md](../sessions-interface.md#decisions).

| Provider    | Package                         | Doc                              | Status                                      |
| ----------- | ------------------------------- | -------------------------------- | ------------------------------------------- |
| Claude      | `packages/provider-claude`      | [claude.md](claude.md)           | Priority. Verified end to end in Simplcode. |
| OpenCode    | `packages/provider-opencode`    | [opencode.md](opencode.md)       | Ported; not yet run for real.               |
| Antigravity | `packages/provider-antigravity` | [antigravity.md](antigravity.md) | Ported; not yet run for real.               |

Codex was dropped, so it has no doc.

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
  - `textGeneration` (`textGeneration.ts`): writes thread titles.
- **The adapter** (`ProviderAdapterV2`, `ProviderAdapter.ts`): `getCapabilities`, `planSelectionTransition` and `openSession`, which returns a session runtime. The runtime streams `ProviderAdapterV2Event`s (threads, turns, items, messages, subagents, requests, plans, terminals) and takes the engine's calls: ensure and resume threads, start, steer, interrupt and compact turns, answer requests, roll back, and the optional extras (stop a task or subagent, apply a model or title live, inject history, background-work probes).
- **Capabilities** (`OrchestrationV2ProviderCapabilities`, in contracts): what the adapter can do, read by the engine before it relies on it: subagents, native goals (`turns.supportsNativeGoals`), rollback, steering, approvals and MCP tools. Access levels are the runtime modes a snapshot offers. File restore isn't part of the contract yet; Claude's file checkpoints are the planned source ([Undo comes from the harness](../sessions-interface.md#undo-comes-from-the-harness-not-from-git)).
- **Delegation tools**: the engine gives each provider session a credential for Simplcode's tool server (`McpProviderSessions.ts`, `mcpSession.ts`), and adapters that can register MCP servers add it as `simplcode`, with the guidance in `orchestrationInstructions.ts`.
- **The host** (`ProviderHost`, `ProviderHost.ts`): what the server gives providers: its folders, the app version, settings, the background-work policy, attachment paths and extracted document text, a credential store, and version compatibility from the model manifest.

provider-core also holds what several providers share: the bundled model manifest and catalog (`modelManifest.ts`, `ModelCatalog.ts`), compatibility policies, subagent projection, failure classification, attachment prompts, runtime instructions, process helpers (`processRunner.ts`, `SpawnWorker.ts`, `ProviderProcesses.ts`, `processGroup.ts`), the installation gate, the reset credit coordinator and which events are worth logging (`providerEventLogPolicy.ts`).

## Layout

Every provider package has the same shape, which follows T3 Code's own provider packages:

```
packages/provider-<name>/
  src/server.ts              what the server wires: the driver, plus any shared service it provides
  src/server/driver.ts       the ProviderDriver
  src/server/adapter.ts      the ProviderAdapterV2 (Claude's has adapter/ beside it)
  src/server/status.ts       status probes and the snapshot
  src/server/textGeneration.ts
  src/server/usage.ts        usage read from the CLI's records
  src/server/usageLimits.ts, auth.ts, skills.ts   where the provider has them
```

Provider-specific files keep their names beside these, such as `ClaudeHome.ts`, `OpenCodeRuntime.ts` or `AntigravityInstallation.ts`. OpenCode has a second adapter for OpenCode 2.x in `src/server/v2/`. Antigravity's ACP helpers are in `src/server/acp/`, and it builds on the shared ACP packages: `packages/provider-acp` (the generic ACP adapter and session runtime) and `packages/effect-acp` (the protocol).

Providers import only from provider-core, contracts, shared and the ACP packages, never from `apps/server`. `pnpm lint`'s module dependency check enforces it, since no provider declares the server as a dependency.

### Claude's adapter

Claude's adapter was one 15,000-line file in T3 Code. Here `src/server/adapter.ts` builds the adapter, and:

- `adapter/` holds its helpers by concern: the SDK query runner, its types and options, launch arguments and settings files, the protocol log, the process tree, history and rollback, access and permission modes (`runtimePolicy.ts`), MCP, attachments, tools and tool results, messages, goals, tasks, subagents, background tasks, approvals, turn results and routing, token usage, errors and constants.
- `adapter/adapterContext.ts` builds what every session of one adapter shares.
- `adapter/session/` holds the factories `openSession` chains to build a session, each from what the earlier ones made: its state, events, retries and watchdogs, background tasks and wakes, tool calls, subagents, the Workflow tool, approvals, assistant text, turns, the SDK message handler, the query, starting, steering and stopping turns, and the runtime the engine drives.

## What the server does

`apps/server/src/provider` holds the generic plumbing:

- `builtInDrivers.ts` registers the three drivers. `ProviderInstanceRegistry.ts` and `ProviderInstanceRegistryHydration.ts` build their instances from settings.
- `ProviderRegistry.ts` keeps status snapshots fresh, runs updates and applies version compatibility. `ModelManifest.ts` fetches newer model manifests and checks them, including Claude's adapter metadata.
- `ProviderAuthService.ts` routes sign-in to each instance's auth controller. `ProviderCredentialStore.ts` keeps credentials.
- `ProviderHostLive.ts` implements `ProviderHost`. `DocumentText.ts` and `documentTextWorker.ts` extract document text, which providers read through the host.
- `EventNdjsonLogger.ts` writes provider event logs; `providerStatusCache.ts` caches snapshots between runs.

The engine (`apps/server/src/orchestration-v2`) reaches an instance's adapter through `ProviderAdapterRegistry.ts` and nothing else.

A few places still know about one provider, by name rather than by import: the engine lists the Claude error tags that mean a turn was refused before its prompt, and the delegation tools and provider process tracking use the shared ACP packages directly.

## Tests

Each package's tests run with `pnpm --filter @mp-lb/simplcode-provider-<name> test`. Tests that need the server's real host, registry or engine stay in the server: Claude's replay testkit (`orchestration-v2/testkit/ClaudeAdapterV2.testkit.ts`), which replays recorded transcripts through the real engine, and Antigravity's driver, status and installation tests in `apps/server/src/provider/`.
