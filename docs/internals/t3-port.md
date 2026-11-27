# Porting from T3 Code

Simplcode reuses T3 Code's chat session wholesale and reinvents only the container around it. The port is incremental and top-down: copy a layer, stub what it needs below, then replace stubs with real ported code over time.

## The boundary

**The session (ported from T3 Code)**

- **Contracts:** Effect Schema types for threads, runs, attempts, execution nodes, messages, provider sessions, runtime requests (approvals and questions), checkpoints; plus the RPC group.
- **Engine:** T3's orchestration-v2, which is event-sourced. Commands go to the Orchestrator, which decides events and side effects under per-thread locks. Events and projections commit in one SQLite transaction, and an outbox worker runs the side effects (start, steer or interrupt a provider turn; respond to a request; checkpoint; rollback).
- **Providers:** `ProviderAdapterV2` and the Claude (later Codex) adapters.
- **Connection:** Effect RPC over WebSocket to a server process that the desktop app spawns.
- **Client state:** client-runtime's per-thread subscription (a snapshot, then events) and its command operations, read in React through Effect atoms.
- **Chat UI:** timeline, composer, attachments, reasoning, tool rows, approvals.

**The container (Simplcode's own)**

- Creating, listing, naming, archiving and opening sessions: the sidebar, routes, the new-session draft, and the header.
- **No projects for users.** T3 requires a `projectId` on every thread, but a thread's working folder is its own `worktreePath`, and the project is mostly a default folder plus a settings key. Simplcode gives each folder a hidden project, as T3's "No project" mode already does for scratch threads, and always sets the thread's `worktreePath`.

**The seam:** `orchestration.launchThread` / `thread.create` (with `projectId` and `worktreePath`), `orchestration.subscribeShell` for the session list, and a chat view keyed by `{ environmentId, threadId }`.

## Layout

The tool mirrors paths within each mapping in `t3-port.json`:

| T3 Code | Simplcode | Status |
| --- | --- | --- |
| `packages/contracts/src` | `packages/contracts/src` | Session closure ported (27 files) |
| `packages/shared/src` | `packages/shared/src` | Engine layer 0 ported |
| `packages/provider-core/src` | `packages/provider-core/src` | Engine layer 0 ported |
| `apps/server/src` | `apps/server/src` | Engine layer 0 ported: engine, persistence, transport and adapters to come |
| `apps/desktop/src/backend` | `apps/desktop/src/backend` | Planned: spawning the server |
| `packages/client-runtime/src` | `packages/client-runtime/src` | Planned |
| `apps/web/src` | `apps/renderer/src` | Planned: chat UI |

The interim packages built before the port (`interim-provider-core`, `provider-claude`, `session`) and the renderer's `sessions/` UI keep the app usable until their ported replacements work, then get deleted.

## Order

Scope is decided top-down; porting goes bottom-up. With the current cuts, the engine (entries `orchestration-v2/Orchestrator.ts` and `runtimeLayer.ts`) is 543 files and about 205k lines in 33 layers, needing 56 stubs. Layers 0–11 are shared utilities, the rest of the contracts (including RPC), persistence and process helpers. Layers 12 and up are the engine itself, version control and checkpoints, provider-core, and the project and workspace services.

1. **Contracts** (done). They're self-contained, so they were copied with their tests (94 pass).
   - Engine layer 0 (done): 190 leaf files across shared, provider-core and the server, with one stub (`sourceControl/SourceControlProviderRegistry.ts`). The 31 runnable upstream test files pass (291 tests).
2. **Engine:** create `apps/server` starting from the Orchestrator and its runtime layer. Use real persistence (`node:sqlite`). Stub feature services (terminal, preview, source control, pull requests, guest share, peers, workflows, scheduled tasks, secrets, MCP apps) as no-op layers.
3. **Claude adapter** inside the server.
4. **Transport:** the session subset of the WebSocket RPC, with the desktop app spawning the server the way T3's `DesktopBackendManager` does.
5. **Client runtime:** connection, thread state and commands.
6. **Chat UI:** the chat view top-down, with workspace panels (git, terminal, preview) stubbed out and Simplcode's container around it.

## Rules

- **Copy with the tool, never by hand.** `zap t t3port -- copy <upstream-path> [--with-deps]` reads the pinned commit, rewrites `@t3tools/*` to `@mp-lb/simplcode-*`, and records each file in `t3-port.json`. Copying never overwrites a file that's already ported unless you pass `--force`.
- **Plan leaves first.** `zap t t3port -- plan <upstream-entry>... [--summary]` walks everything the entries import, stopping at the `cuts` in `t3-port.json` (features we don't port), and prints it in layers: each layer depends only on the layers below it, so it can be copied, compiled and tested once those are in. It also lists the stubs the cuts require. Decide scope top-down (entries and cuts), then port bottom-up, layer by layer.
- **Install what T3 installs.** `zap t t3port -- deps` lists the npm packages ported files import, with the versions T3 declares; install those versions.
- **Bring tests across as they become runnable.** `zap t t3port -- tests` copies upstream tests for ported files once everything they import is ported or installed (`--verbose` shows what the rest are waiting for). Run it after each layer.
- **Find the next work.** `zap t t3port -- frontier` lists upstream files that ported code imports but that aren't ported yet. Each one gets copied, stubbed or cut.
- **Don't restyle ported files.** They keep T3's structure and style so they stay diffable against upstream. ESLint skips every file in `t3-port.json`. Simplcode's conventions apply to new code: the container, stubs and glue.
- **Record changes.** After editing a ported file, run `zap t t3port -- mark <path> modified`. A stub replacing an upstream file is marked `stub` and starts with a comment naming what it stands in for.
- **Stub at service boundaries.** Prefer replacing an unwanted service's Effect layer with a no-op implementation over editing the code that calls it.

## Tooling

- Effect is pinned to T3's version (4.1.5).
- Ported packages extend `etc/tsconfig.t3-port.json`, which matches T3's compiler settings.
- Their tests use vitest 5 through `etc/vitest.t3-port.config.ts`, which aliases T3's `vite-plus/test` import to vitest.
- `pnpm-workspace.yaml` drops the Claude Agent SDK's bundled binaries, as T3 does, because Simplcode runs the installed `claude`.
- T3's own toolchain (vite-plus, tsgo, oxlint plugins) isn't adopted; the copied code compiles with standard TypeScript.
