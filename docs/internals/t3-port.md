# Porting from T3 Code

Simplcode reuses T3 Code's chat engine wholesale and seals it behind its own sessions interface ([sessions-interface.md](sessions-interface.md)). The port is incremental: decide scope from the top (entry files and cuts), then copy bottom-up, one layer at a time, so every layer compiles and tests against what's already there.

## The boundary

**The engine (ported from T3 Code, inside the server)**

- **Contracts:** Effect Schema types for threads, runs, attempts, execution nodes, messages, provider sessions, runtime requests (approvals and questions), checkpoints; plus the RPC group.
- **Engine:** T3's orchestration-v2, which is event-sourced. Commands go to the Orchestrator, which decides events and side effects under per-thread locks. Events and projections commit in one SQLite transaction, and an outbox worker runs the side effects (start, steer or interrupt a provider turn; respond to a request; checkpoint; rollback).
- **Providers:** `ProviderAdapterV2` and three drivers: Claude, OpenCode (open models such as GLM and Kimi) and Antigravity (Google's Gemini, over the Agent Client Protocol). Codex was ported, then removed.
- **Server:** T3's `server.ts`, trimmed to what the engine needs.

**Simplcode's own**

- **The sessions interface** (`packages/sessions`): nine calls, with no T3 concept in them.
- **The translation** (`apps/server/src/sessions`): serves the interface at `GET /sessions` by calling the engine's services directly (`sessions/engine`), and translates threads, projections and provider instances into sessions, transcripts and providers. Nothing else in Simplcode touches the engine.
- **The desktop UI** (`apps/renderer`): talks only to the sessions interface. No T3 client code is ported.
- **No projects for users.** T3 requires a `projectId` on every thread. Every session belongs to the engine's scratch project and runs in its own folder under the server home (`sessions/<id>`), through T3's existing-worktree strategy.

## Layout

The tool mirrors paths within each mapping in `t3-port.json`:

| T3 Code                                  | Simplcode                    | Status                                      |
| ---------------------------------------- | ---------------------------- | ------------------------------------------- |
| `packages/contracts/src`                 | `packages/contracts/src`     | All ported                                  |
| `packages/shared/src`                    | `packages/shared/src`        | What the adapters need                      |
| `packages/provider-core/src`             | `packages/provider-core/src` | What the adapters need                      |
| `packages/tailscale/src`                 | `packages/tailscale/src`     | All ported                                  |
| `packages/provider-acp/src`              | `packages/provider-acp/src`  | One stub: the Linux process-tree controller |
| `apps/server/src`                        | `apps/server/src`            | Engine, drivers, persistence and transport  |
| `packages/provider-opencode/src`         | same                         | The OpenCode driver                         |
| `packages/{provider-acp,effect-acp}/src` | same                         | The Agent Client Protocol, for Antigravity  |

## Order

Scope is decided top-down; porting goes bottom-up.

1. **Contracts** (done), with their tests.
2. **Claude and Codex adapters** (done): `orchestration-v2/Adapters/ClaudeAdapterV2.ts` and `CodexAdapterV2.ts`, with everything they import. That's 253 files and about 160k lines, including 57k lines of generated Codex app-server schema. Their own tests run through T3's orchestrator test harness, so they arrive with the engine. Every other runnable upstream test passes (about 1,950).
3. **Engine** (done): the Orchestrator and its runtime layer (`orchestration-v2/Orchestrator.ts`, `runtimeLayer.ts`). With the adapters that's about 590 files and 290k lines, with 41 stubs. `runtimeLayer.ts` is trimmed to leave out workflows, peer links, secret requests, feedback cards and guest sharing.
   - Its testkit is ported too (`orchestration-v2/testkit`), with the Claude and Codex replay fixtures: recorded provider transcripts replayed through the real Orchestrator, covering turns, tool calls, approvals, interrupts, steering, subagents, plans and rollback. Cursor's recovery case and the CLIProxy usage-limit case are removed from their suites.
4. **Server** (done): T3's `server.ts`, trimmed to what the engine needs, behind Simplcode's entry point `apps/server/src/simplcode/main.ts`. It serves T3's HTTP auth routes (sign-in and WebSocket tickets), the attachment upload and asset routes, and the sessions interface at `/sessions`. T3's own WebSocket (`ws.ts`) isn't ported: the sessions interface calls the engine's services directly. `pnpm --filter @mp-lb/simplcode-server smoke [message] [provider] [model]` starts the server as the desktop app does (bootstrap token on fd 3), signs in, and runs one real session through the sessions interface (`SMOKE_SERVER_LOGS=1` shows the server's logs). `pnpm --filter @mp-lb/simplcode-server e2e [provider] [model]` runs real sessions covering an image attachment, an approval, a question, stopping and a subagent (which must stay out of the session list), and fails if any misbehaves. `pnpm --filter @mp-lb/simplcode-server check-home <copy-of-a-server-home>` opens every saved session in a copy of a real server home (the desktop app's is `~/.config/Simplcode Dev/server`), to check saved data still loads after changing contracts. Run it after removing engine code: generated stubs type layers as `any`, so typecheck can't tell when a service the server needs at startup is gone.
   4b. **OpenCode and Antigravity drivers** (done): registered in `provider/builtInDrivers.ts`, with OpenCode's runtime and Antigravity's installation restored in `server.ts`. T3 ships both turned off; Simplcode turns them on by default (`DEFAULT_DISABLED_PROVIDER_DRIVERS` and their `enabled` settings defaults), since it has no settings screen. Each reports itself unavailable until its CLI is installed and signed in.
5. **Desktop app** (done): the desktop app starts the server as T3's does (`apps/desktop/src/backend`) and gives the window its address and a bearer token (`window.simplcode.server`).
6. **Sessions interface** (done): `packages/sessions` defines it, `apps/server/src/sessions` serves it over the engine, and the renderer's screens (`apps/renderer/src/sessions`) use only it. This replaced the first version of the UI, which ran on T3's client runtime (`packages/client-runtime` and T3's web wiring in `apps/renderer/src/t3`); both were deleted.
7. **Shrinking the box** (in progress): removing engine code Simplcode never reaches. [engine-inventory.md](engine-inventory.md) lists every engine feature as keep, drop or simplify, and the order of work.
   - Done: files nothing reaches from an entry point, worker or live test; T3's RPC layer (`ws.ts`); startup's keybindings watcher and automatic git pull of every project; services only T3's clients used (editor launchers, remote targets, themes, database maintenance, provider CLI maintenance, thread issue linking); the orchestration and projects HTTP groups; importing sessions from other agents' history, scratch-thread promotion, MCP apps, worktree branch sync and usage-limit recovery.
   - Git: Simplcode runs agents in plain folders and doesn't integrate with git. The engine's git, version-control and checkpoint services (`git/GitWorkflowService.ts`, `vcs/GitVcsDriver.ts`, `vcs/VcsProcess.ts`, `checkpointing/CheckpointStore.ts`) are stubs that see no repositories, so the engine skips worktrees, branches, status and checkpoints; calls that would change a repository throw `SimplcodeUnsupportedError`. `partlyUnsupported` (in `@mp-lb/simplcode-shared/simplcodeUnsupported`) builds such a stub: named members answer, the rest refuse. The engine logic that only ran for repositories is gone: task folders, project cloning, worktree setup and setup scripts, git branches in thread launch (whose workspace strategy is now only an existing folder), and checkpoint file snapshots and restores. Checkpoint records stay, because rewinding the conversation looks them up; a rewind must pass `restoreFiles: false`, as before. T3's sidebar stream (`ShellStream.ts`) went too: sessions keep the one event filter they used, in `sessions/engine/threadListChanges.ts`.
   - Saved data: Simplcode keeps no compatibility with data saved by older builds, so a database or settings file from an earlier build may fail to load; delete it and start fresh. T3's 119 migrations are collapsed into one baseline (`persistence/Migrations/001_Baseline.ts`) that creates the current schema directly, through a plain Effect `Migrator`; add schema changes as migration 2 onwards. The baseline leaves out tables and columns nothing reads or writes any more (T3's v1 projections, scheduled tasks and webhooks, workflows, peer links, issue trackers, pull request tables, agent feedback, layout approvals, the unread message search index, and delegated-task leftovers). The code that only served old data went with them: the migration compatibility checks and per-migration progress reporting, the V2 preview reconciliation, the v1 database copy and thread importer, taking over from servers that predate the ownership lock, the settings migrations that read old settings keys and v1 tables, reading composer context out of the text of old messages, and keeping subagent thread ids from before they were shortened.
   - Pull requests, issues and guest sharing: removed end to end. The engine loses the pull request, issue and guest-share commands and events, the pull request watch and its wakes, the pull request and issue fields on threads, sessions and `thread.metadata.update`, and the guest fields on `message.dispatch`. The contracts lose their pull request, issue, guest-share and review-guide modules, RPC methods and the pull request HTTP group, with the settings, capabilities, milestones and MCP capabilities that served them. Source control host media, thread title link lookups, pull request content and review guide generation (with the read-only "investigate" mode only review guides used) went too, and with them `packages/source-control-core` and `packages/source-control-definitions`. The baseline's active-shell index no longer covers a thread's first pull request link.
   - Codex: removed, with its driver, adapter, app-server schema package (`packages/effect-codex-app-server`), installation, usage readers, title generator and replay fixtures. Claude is the default provider in contracts and settings. Engine tests that used Codex's capabilities as a generic provider use `testkit/FullProviderCapabilities.ts`; the provider-switch tests still name a fake second provider `codex`. Ported files that branch on many upstream providers (usage limits, failure messages, the provider registry) keep their dormant Codex branches, like those for Cursor and Grok.

## Rules

- **Copy with the tool, never by hand.** `zap t t3port -- copy <upstream-path> [--with-deps]` reads the pinned commit, rewrites `@t3tools/*` to `@mp-lb/simplcode-*`, and records each file in `t3-port.json`. Copying never overwrites a file that's already ported unless you pass `--force`.
- **Plan leaves first.** `zap t t3port -- plan <upstream-entry>... [--summary]` walks everything the entries import, stopping at the `cuts` in `t3-port.json` (features we don't port), and prints it in layers: each layer depends only on the layers below it, so it can be copied, compiled and tested once those are in. It also lists the stubs the cuts require. Decide scope top-down (entries and cuts), then port bottom-up, layer by layer.
- **Install what T3 installs.** `zap t t3port -- deps` lists the npm packages ported files import, with the versions T3 declares; install those versions.
- **Bring tests across as they become runnable.** `zap t t3port -- tests [path-prefix...]` copies upstream tests for ported files once everything they import is ported or installed (`--verbose` shows what the rest are waiting for). Run it after each layer. Without path prefixes it copies every runnable test in the repo, so pass the folders you just ported when you only want theirs.
- **Find the next work.** `zap t t3port -- frontier` lists upstream files that ported code imports but that aren't ported yet. Each one gets copied, stubbed or cut.
- **Don't restyle ported files.** They keep T3's structure and style so they stay diffable against upstream. ESLint skips every file in `t3-port.json`. Simplcode's conventions apply to new code: the container, stubs and glue.
- **Record changes.** After editing a ported file, run `zap t t3port -- mark <path> modified`. A stub replacing an upstream file is marked `stub` and starts with a comment naming what it stands in for.
- **Handle each cut import on its merits.** The planner lists the cut files that ported code imports. For each one:
  - If it's small and self-contained, port it anyway (for example `mcpApps/McpAppSnapshot.ts`). The planner treats a ported file as in scope even under a cut.
  - If it's a feature Simplcode doesn't have, write a stub that reports it as absent: a no-op service layer, an empty registry, a lookup that finds nothing. Give the stub only the members ported code uses, copying upstream code where callers need real behaviour (for example the secret-field helpers in `sourceControlHostSecrets.ts`).
  - If it's a registry of things Simplcode doesn't ship, such as the packaged provider clients, trim the importer and mark it `modified`. The planner then follows the modified file's own imports.
- **Cut whole features at their root.** Check what a cut saves with `plan ... --cut=<prefix>` before stubbing its leaves. Cutting T3's managed Codex (`provider/CodexManagedRuntime.ts`) removed the auth, ownership and cloud stack from the adapters' scope. Drop copied files that leave the scope, so every ported file compiles.
- **Generate stubs for whole cut subsystems.** `zap t t3port -- stub-cuts` writes a placeholder for every cut module ported code imports, exporting just the names it uses (typed `any`): layers provide nothing, and anything else throws `SimplcodeUnsupportedError` when called or yielded. It also tops up hand-written stubs with names they lack. Placeholders are only safe off the happy path: anything called at startup or on the session path needs a hand-written stub with real types and behaviour (for example `cloud/traceRelayRequest.ts`, which wraps every HTTP request).
- **Trim composition roots instead of stubbing services only to wire them in.** `runtimeLayer.ts` builds every engine service; dropping a feature's wiring there (marked `modified`) beats stubbing a service nothing else calls.
- **Skip tests that exercise stubbed behaviour.** List them under `skippedTests` in `t3-port.json` with the reason; `tests` won't copy them again.
- **The resolver follows package export maps.** A ported package that T3 imports through named subpaths needs T3's `exports` map in its package.json.
- **Look for files imports don't reach.** The planner only follows imports, so check for entry scripts started by path (such as `process-launcher.ts`), JSON assets, recorded transcripts (`testkit/fixtures/*/<provider>_transcript.ndjson`, copied for Claude and Codex only), test fixtures outside `src`, and integration tests whose names don't match a source file (`*.integration.test.ts`).
- **Package names change only in module specifiers.** Strings that name T3 packages, such as Effect service tags (`"@t3tools/shared/HostProcess/Platform"`), stay as upstream wrote them, so stubs copy upstream tags verbatim.

## Tooling

- Effect is pinned to T3's version (4.1.5).
- Ported packages typecheck with `@effect/tsgo` (`effect-tsgo tsrs`), as T3 does. tsc 5.9 infers some Effect code differently and is much slower.
- `apps/server`'s version is T3's at the pinned commit (0.1.13), because the provider compatibility rules in `model-manifest.json` key on it. Bump it with the commit.
- Ported packages extend `etc/tsconfig.t3-port.json`, which matches T3's compiler settings.
- Their tests use vitest 5 through `etc/vitest.t3-port.config.ts`, which aliases T3's `vite-plus/test` import to vitest and copies T3's test settings: 60-second timeouts, faked timers, and setup files that keep the person's git config and provider credentials out of tests.
- `pnpm-workspace.yaml` drops the Claude Agent SDK's bundled binaries, as T3 does, because Simplcode runs the installed `claude`.
- T3's patches to `effect`, `@effect/platform-node-shared` and its markdown stack (micromark, mdast, the LLM math tokenizer) live in `patches/`, with matching pins in `pnpm-workspace.yaml`. Ported code relies on them. The `@effect/vitest` patch isn't taken, because it points at vite-plus.
- Ported packages pin the versions in T3's lockfile where they differ from a fresh resolve, such as `@anthropic-ai/claude-agent-sdk` 0.3.321 and its `@anthropic-ai/sdk` 0.93.0 peer.
- Packages outside the port that use vitest 4 must declare it, or pnpm may resolve their test libraries against the port's vitest 5.
- T3's own toolchain (vite-plus, tsgo, oxlint plugins) isn't adopted; the copied code compiles with standard TypeScript.
