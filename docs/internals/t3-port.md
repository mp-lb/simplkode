# Porting from T3 Code

Simplcode reuses T3 Code's chat session wholesale and reinvents only the container around it. The port is incremental: decide scope from the top (entry files and cuts), then copy bottom-up, one layer at a time, so every layer compiles and tests against what's already there.

## The boundary

**The session (ported from T3 Code)**

- **Contracts:** Effect Schema types for threads, runs, attempts, execution nodes, messages, provider sessions, runtime requests (approvals and questions), checkpoints; plus the RPC group.
- **Engine:** T3's orchestration-v2, which is event-sourced. Commands go to the Orchestrator, which decides events and side effects under per-thread locks. Events and projections commit in one SQLite transaction, and an outbox worker runs the side effects (start, steer or interrupt a provider turn; respond to a request; checkpoint; rollback).
- **Providers:** `ProviderAdapterV2` and the Claude and Codex adapters.
- **Connection:** Effect RPC over WebSocket to a server process that the desktop app spawns.
- **Client state:** client-runtime's per-thread subscription (a snapshot, then events) and its command operations, read in React through Effect atoms.
- **Chat UI:** timeline, composer, attachments, reasoning, tool rows, approvals.

**The container (Simplcode's own)**

- Creating, listing, naming, archiving and opening sessions: the sidebar, routes, the new-session draft, and the header.
- **No projects for users.** T3 requires a `projectId` on every thread, but a thread's working folder is its own `worktreePath`, and the project is mostly a default folder plus a settings key. Simplcode gives each folder a hidden project, as T3's "No project" mode already does for scratch threads, and always sets the thread's `worktreePath`.

**The seam:** `orchestration.launchThread` / `thread.create` (with `projectId` and `worktreePath`), `orchestration.subscribeShell` for the session list, and a chat view keyed by `{ environmentId, threadId }`.

## Layout

The tool mirrors paths within each mapping in `t3-port.json`:

| T3 Code                                       | Simplcode                     | Status                                                                                      |
| --------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------- |
| `packages/contracts/src`                      | `packages/contracts/src`      | All ported                                                                                  |
| `packages/shared/src`                         | `packages/shared/src`         | What the adapters need                                                                      |
| `packages/provider-core/src`                  | `packages/provider-core/src`  | What the adapters need                                                                      |
| `packages/effect-codex-app-server/{src,test}` | same                          | What the Codex adapter needs                                                                |
| `packages/tailscale/src`                      | `packages/tailscale/src`      | All ported                                                                                  |
| `packages/provider-acp/src`                   | `packages/provider-acp/src`   | One stub: the Linux process-tree controller                                                 |
| `apps/server/src`                             | `apps/server/src`             | Claude and Codex adapters and their dependencies; engine, persistence and transport to come |
| `apps/desktop/src/backend`                    | `apps/desktop/src/backend`    | Planned: spawning the server                                                                |
| `packages/client-runtime/src`                 | `packages/client-runtime/src` | Planned                                                                                     |
| `apps/web/src`                                | `apps/renderer/src`           | Planned: chat UI                                                                            |

## Order

Scope is decided top-down; porting goes bottom-up.

1. **Contracts** (done), with their tests.
2. **Claude and Codex adapters** (done): `orchestration-v2/Adapters/ClaudeAdapterV2.ts` and `CodexAdapterV2.ts`, with everything they import. That's 253 files and about 160k lines, including 57k lines of generated Codex app-server schema. Their own tests run through T3's orchestrator test harness, so they arrive with the engine. Every other runnable upstream test passes (about 1,950).
3. **Engine** (done): the Orchestrator and its runtime layer (`orchestration-v2/Orchestrator.ts`, `runtimeLayer.ts`). With the adapters that's about 590 files and 290k lines, with 41 stubs. `runtimeLayer.ts` is trimmed to leave out workflows, peer links, secret requests, feedback cards and guest sharing.
   - Its testkit is ported too (`orchestration-v2/testkit`), with the Claude and Codex replay fixtures: recorded provider transcripts replayed through the real Orchestrator, covering turns, tool calls, approvals, interrupts, steering, subagents, plans and rollback. Cursor's recovery case and the CLIProxy usage-limit case are removed from their suites.
4. **Server and transport** (done for the session path): T3's `server.ts` and `ws.ts`, trimmed to the session subset, behind Simplcode's entry point `apps/server/src/simplcode/main.ts`. It serves T3's HTTP auth routes and the WebSocket RPC (orchestration, server config and settings, provider auth, projects, files, MCP apps); every other RPC and unported HTTP route group fails as unsupported. `pnpm --filter @mp-lb/simplcode-server smoke [folder] [message]` starts it as the desktop app will (bootstrap token on fd 3), signs in, and runs one real Claude session over the socket. Next: the desktop app spawning it, as T3's `DesktopBackendManager` does.
5. **Desktop and client** (done for the session path): the desktop app starts the server (`apps/desktop/src/backend`) and exposes the part of T3's `window.desktopBridge` its connection code uses. `packages/client-runtime` is T3's client runtime, and `apps/renderer/src/t3` (alias `~`) holds T3's web wiring: connection runtime, atom registry, thread and project state, i18n and timeline derivation. The renderer compiles with T3's web compiler settings and typechecks with tsgo.
6. **Chat UI** (first version): Simplcode's own screens in `apps/renderer/src/sessions` read T3's atoms and run its commands. A session runs in the server's scratch project with its folder as the workspace (T3's existing-worktree strategy), so there are no user-visible projects. The composer handles attachments (T3's signed upload URLs; images, files, and document text via `bin.ts __document-text`), a model picker (Forum's design, fed by T3's provider instances; a session keeps its agent), and T3's access modes. Pending approvals show as a card above the composer, answered with T3's `respondToApproval`. Reasoning items render as collapsible thinking rows. Not yet: questions from the agent (`user_input` requests), reasoning effort and other model options, rich tool rows.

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
- **The resolver follows package export maps and apps/web's `~` alias.** A ported package that T3 imports through named subpaths (such as `@t3tools/client-runtime/model-traits`) needs T3's `exports` map in its package.json.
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
