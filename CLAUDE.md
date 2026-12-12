<!-- Standard -->

## Agent context

Agent instructions are compiled from reusable blocks in `context/`, with `context/index.md` listing the blocks in order. This keeps shared and repo-specific instructions easy to maintain.

Edit the blocks and index in `context/`. Run `zap task context-build` when you want to regenerate `AGENTS.md` and `CLAUDE.md`, and commit both outputs together. Shared context updates do not require downstream repos to recompile: the committed files remain the repo’s chosen snapshot until it opts into a refresh. New repos compile once during setup.




## Code style

- Use PascalCase for components
- Files should have 1 export, and should be named the same. E.g. MyComponent lives in MyComponent.tsx
- Use camelCase for constants, functions, mongo collections
- Use train_case for typed strings
- File routers are an exception
- Generally 1 function/class per file

### Functional decomposition

Good functional decomposition is essential. This applies to react components, hooks, backend functions. Continuously abstract and centralise important code. Functions should be small and "do one thing".

### Code organization

Maintain an extreme approach to code organization. Functions/components should never be large or complex. Generally every function should have it's own file. Those files should be well organised. Continuously break down programs and organise files so that it's always crystal clear what modules relate to each other. You have permission to do this at all times. Flag concerns with the developer if unsure.

Take extra care when organizing tests.

### Tech debt

In general, follow the boy scout principle. But if you come across tech debt that's too big to address, add a .md doc to docs/tech-debt and raise it with the user.


## Project

simplkode 👾 is a coding agent orchestrator, shipped as an Electron desktop app. It is a pnpm workspace: applications live in `apps/`, shared packages in `packages/`, and shared tooling config in `etc/`.

- `apps/desktop` (`@mp-lb/simplkode-desktop`): Electron main process and sandboxed preload. Orchestration and anything needing Node or the OS runs here. Its build bundles `apps/renderer` into `dist/renderer`.
- `apps/renderer` (`@mp-lb/simplkode-renderer`): React + Vite + shadcn UI loaded by the desktop window. It also builds the remote control phone page (`phone.html`, `src/phone`: the same screens over a relay, see [docs/internals/remote-control.md](docs/internals/remote-control.md)); otherwise it is not deployed as a website. It reaches the main process through the `window.simplkode` preload bridge, and the local server only through the sessions interface (`packages/sessions`). `src/sessions` holds the session screens.
- `apps/landing-page` (`@mp-lb/simplkode-landing-page`): Next.js marketing and download page.
- `apps/cli` (`simplkode` on npm): the `simplkode` command line, also installed as `sk`: `simplkode up` runs a computer headless with the server bundled beside it, and the other commands drive the running app through its app calls (`status`, `login`, `logout`, `repos export|import`). `zap task cli-link` builds it and `npm link`s it, in place of the published one. See [docs/internals/cli.md](docs/internals/cli.md).
- `packages/core` (`@mp-lb/simplkode-core`): domain logic and schemas shared by main and renderer.
- `packages/account` (`@mp-lb/simplkode-account`): simplkode's clients on MAP Lab accounts (`accountConfigs`), shared by the desktop app, the phone page and the remote relay. Signing in itself is the shared `@mp-lb/maplab-accounts` package.
- `packages/sessions` (`@mp-lb/simplkode-sessions`): simplkode's sessions interface, the one way clients start, drive and watch chat sessions. Clients never use the ported T3 Code packages, except the feed's `watchFeed` stream, which carries the engine's own types (see the T3 port doc); `apps/server/src/sessions` is the only code that touches both. See [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md).
- `packages/app` (`@mp-lb/simplkode-app`): the app's own calls beside the sessions interface, for what the app knows about sessions that sessions don't (snoozes, archive). `apps/server/src/app` serves them. See [docs/internals/app.md](docs/internals/app.md).
- `packages/system` (`@mp-lb/simplkode-system`): this machine, done the right way on each OS (running commands, finding programs, opening browsers, folders and terminals); anything it can't do on an OS fails as `unsupported_platform`.
- `packages/integration-core` (`@mp-lb/simplkode-integration-core`): the contract for the integration center's drivers, which install and connect what simplkode works with (each provider's in its package's `setup` entry). See [docs/internals/integrations.md](docs/internals/integrations.md).
- `apps/server/src/importers` and `apps/renderer/src/importers`: importing chats from T3 Code and Claude Code, kept apart from the rest of the app (see [docs/internals/app.md](docs/internals/app.md#importing-chats)).
- `packages/contracts` (`@mp-lb/simplkode-contracts`): session contracts ported from T3 Code (Effect Schema). See [docs/internals/t3-port.md](docs/internals/t3-port.md).
- `apps/server`, `packages/shared` and the other ported packages: T3 Code's chat engine (orchestration, persistence and the generic provider plumbing), ported as described in [docs/internals/t3-port.md](docs/internals/t3-port.md). The desktop app runs `apps/server` as a local child process; clients reach it only through the sessions interface.
- `packages/provider-core` (`@mp-lb/simplkode-provider-core`): the provider contract every provider implements, and the helpers providers share. `packages/provider-claude`, `packages/provider-codex`, `packages/provider-opencode` and `packages/provider-antigravity` each implement it for one harness, and never import from `apps/server`; Codex builds on its app-server protocol package (`packages/effect-codex-app-server`), and Antigravity on the shared ACP packages (`packages/provider-acp`, `packages/effect-acp`). See [docs/internals/providers/README.md](docs/internals/providers/README.md).

simplkode's own data never leaves the computer: there is no hosted backend for chats. The exception is preparing a new chat, which sends its draft message with the repo list and recent chats' labels to a model through a hosted Worker ([the organizer](docs/internals/app.md#the-organizer)). The one sign-in is the optional MAP Lab account for remote control (`packages/account`, see [docs/internals/remote-control.md](docs/internals/remote-control.md)). The local server keeps chats in `~/Documents/simplkode` (`~/Documents/simplkode dev` for dev builds): the engine's SQLite database and one folder per chat. See [Where state lives](docs/internals/sessions-interface.md#where-state-lives).

Run `zap up` to start the renderer dev server and the Electron window (default profile). `zap --profile landing up` runs the landing page. `zap task desktop-package` builds an unsigned local package for the host OS.

On Linux hosts that restrict unprivileged user namespaces (Ubuntu 24+), the unpackaged Electron binary cannot start its Chromium sandbox. Set `ELECTRON_DISABLE_SANDBOX=1` in your local, uncommitted `.env` for development only. Never disable sandboxing in code or packaged builds.

Run `pnpm deadcode` before finishing a change that removes code: it runs knip (`knip.json`: unused files, exports, types and dependencies) and then the typecheck with `--noUnusedLocals --noUnusedParameters`. Both should come back clean. `pnpm knip` runs knip alone. knip can't see unused members of a service's interface, so check callers by hand when you remove one.

## Based on T3 Code

simplkode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it.

Think of simplkode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**Port the engine, seal it behind the sessions interface.** T3 Code's engine (contracts, orchestration, provider adapters, persistence) is copied rather than rewritten, and lives only inside the server. Everything users and clients see is simplkode's own and goes through the sessions interface (`packages/sessions`, see [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md)). No T3 type or concept may cross it: `apps/server/src/sessions` is the one place that translates.

**Three layers.** Think of the app as:

- **App container** (simplkode's own): sessions as a collection, organising, tags, snoozing, archiving, settings.
- **Session client** (the feed, ported from T3 Code): renders one session's transcript, live: messages, tool work, the working timer, lifecycle rows such as "Connecting to Claude". It stays as close to T3's client as it can, so a feed problem can usually be solved by looking at how T3 does it. It lives in `apps/renderer/src/sessions/feed/t3like` (ported files keep T3's paths below it), and is the only feed. The session header's overflow menu also offers two debug views in its place: Raw (the feed data `watchFeed` sends) and Processed (T3's timeline rows and the run state behind them, built from that data). T3's own row components render the T3-like feed, as a plain list in the session view's scroll container. The message composer is not part of it.
- **Session server** (adapted from T3 Code): the engine behind the sessions interface. It's an adaptation rather than the original code, but close enough that T3 is still the first place to look.

The feed is the one exception to keeping T3 client code and types out. It's ported with the tool like the engine, and it reads the same data T3's client does: the sessions interface's `watchFeed` streams the parts of the engine's thread T3 builds its timeline from (the thread, turn items, runs, attempts, nodes, plans, provider sessions, threads and turns), in the engine's own types. That stream is the only place engine types reach a client; everything else goes through simplkode's own transcript.

**A session is an agent, not a project.** Sessions have no project, repository or branch, only optional working folders (any number, none primary), and the orchestrator doesn't do git, worktrees or diffs: agents do that themselves when told. Undo comes from the harness (Claude's file checkpoints), never from git or simplkode's own snapshots. Prefer leaning on what a harness does natively over building a feature for every provider; fewer features on some providers is an accepted trade-off. Don't build project-scoped settings, navigation or UI. The decisions behind this are in [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md#decisions).

Port with `zap t t3port -- <command>` and follow [docs/internals/t3-port.md](docs/internals/t3-port.md): copy files with the tool (never by hand), don't restyle ported files, mark changed files `modified`, and cut unwanted features together with their call sites rather than stubbing them.

## Effect

We write TypeScript with [Effect](https://effect.website) because T3 Code does, and because it gives us typed errors and dependencies, and structured concurrency: streams, interruption and cleanup are far more reliable than with promises, which matters in a system built on long-running, cancellable agent streams.

**Version: Effect 4 (`effect@4.1.5`), not Effect 3.** Every `effect` and `@effect/*` package uses this exact version; `pnpm-workspace.yaml` pins `effect` in its overrides because we patch it (`patches/`). Upgrade them all together, and only deliberately. Most Effect code online and in model training is Effect 3, so check the installed types (`node_modules/effect/dist/*.d.ts`) or nearby code before using an API you remember. The usual mix-ups: the platform, RPC, SQL and HTTP packages are folded into `effect` itself (`effect/rpc/RpcGroup`, `effect/sql/SqlClient`, `effect/http/HttpClient`; only Node bindings stay in `@effect/platform-node`). Services are `Context.Service` classes and `Context.Reference` (there's no `Context.Tag`, `Effect.Tag`, `Effect.Service` or `FiberRef`), and `Layer.effect` handles scoped layers (no `Layer.scoped`). `Either` is now `Result`. Renamed `Effect` functions: `catchAll` → `catch`, `catchAllCause` → `catchCause`, `catchSome` → `catchIf`/`catchFilter`, `either` → `result`, `async` → `callback`, `fork` → `forkChild`, `forkDaemon` → `forkDetach`. In Schema, `Union` and `Literals` take arrays (`Schema.Union([A, B])`, `Schema.Literals(["a", "b"])`; `Schema.Literal` takes one value), `Record` takes two arguments (`Schema.Record(key, value)`), optional fields are `Schema.optionalKey` or `Schema.optional`, and decoding into an Effect is `Schema.decodeUnknownEffect`. Write functions with `Effect.fn("name")(function* () { ... })`, as the rest of the code does.

**Schemas: Effect Schema only, no Zod.** Effect Schema replaces Zod here, including where shared standards suggest Zod. Name a schema after its type (`export const BuildInfo = Schema.Struct(...)`, `export type BuildInfo = typeof BuildInfo.Type`) and share it between server, client and UI. For a form library or anything else that takes a validator, pass `Schema.toStandardSchemaV1(MySchema)` (react-hook-form's `standardSchemaResolver`, TanStack Form directly), or produce JSON Schema. If a library only takes Zod, convert that one schema where it's used rather than adding Zod schemas or generating them.

**Boundaries: Effect is the default everywhere, not just in the T3-like parts.** We decided not to fence Effect into the code ported from T3 Code. Splitting the app into Effect and plain halves would put a translation layer between our own modules, lose typed errors and interruption at every crossing, and make porting from T3 harder. So the server, the engine, providers, the sessions and app interfaces, and the shared packages are all Effect. Leave Effect only at these edges:

- **Third-party libraries.** Wrap promise and callback APIs where they're called, with `Effect.tryPromise` or `Effect.callback` (passing on the `AbortSignal` so interruption reaches them), and give their failures a typed error. Code that hands a callback to a library runs Effects with a runtime taken from context (`Effect.runForkWith` / `Effect.runPromiseWith`), as `packages/provider-claude/src/server/adapter/queryRunner.ts` does.
- **React UI.** Components, hooks and the renderer's own logic don't run Effects. They reach the server through the adapter in `apps/renderer/src/server`, which hands back promises and plain values: `callSessions` (a call's value or a message for the user), `runCall` (how a call ended, for callers that need the error or to cancel with an `AbortSignal`), `followStream` (follow a stream, with `cancel` and `done`), `useLiveStream` (a stream folded into state while mounted) and `openSessionsConnection`. Add helpers there rather than calling `Effect.run*` elsewhere. Using Effect's data types is fine (decoding with a Schema, formatting a `DateTime` from the feed). The T3-like feed (`apps/renderer/src/sessions/feed/t3like`) is the exception: it uses Effect directly, as T3's client does.
- **Program entry points.** `Effect.run*` and `NodeRuntime.runMain` belong only at the very top of a program (server and CLI entry, scripts) or inside the adapters above, never in the middle of Effect code.

A few small packages that never touch the engine are plain TypeScript today: the Electron main process (`apps/desktop`), `packages/account`, `packages/core` and the remote relay packages. Don't add boundaries to keep new code plain: if one of them grows real async or streaming logic, write it in Effect.

## Standards and extensions

Coding standards for this stack are skills. Use the matching one before changing the corresponding code:

- `fssstack-code-style`: TypeScript style and package boundaries.
- `fssstack-frontend`: components, layout, data fetching, states and formatting.
- `fssstack-backend`: data modelling, errors, logging, events, roles and environment variables.
- `fssstack-libraries`: publishable libraries and CLIs.

Patterns we use often are skills too, named `dev-*-pattern` (for example `dev-first-class-jobs-pattern` or `dev-plugin-module-pattern`). When asked to use a pattern by name, use its skill.

Discover extensions with `fm ls shared/fssstack/extensions --store mp-lb/stackforge`, then read `fm read shared/fssstack/extensions/<extension>/README.md --store mp-lb/stackforge` for setup or updates. Follow the installed repo's configuration and preserve its specific behavior.

Read guidance remotely as needed. Do not create a repo Forum store or `.forum/` documentation sync configuration, or install local mirrors of standards, extensions, skills or examples. Keep repo-specific documentation in `docs/`.



## Development

Use Zapper for processes and tasks: `zap status`, `zap up`, `zap logs <service> --no-follow`, and `zap task <task>`. Inspect the existing stack before starting another copy. Services and tasks that need environment variables must receive Zapper's resolved environment.

Keep service names, dynamic ports and task commands in `zap.yaml`; do not hardcode development ports. Non-secret defaults live in `.env.local`; secrets belong in ignored `.env` or the configured secret source. Never put secret values in context.

The canonical tool versions are `.node-version` and `package.json#packageManager`; preserve them when changing local tooling or CI.

### Local tool versions

Mise is the base layer: it selects Node and the package manager. Zapper runs tasks and services on top of those tools. Run `mise trust` and `mise install` for checkout setup. With mise’s shell integration or shims configured, run commands normally, such as `zap task <task>`. Otherwise use `mise exec -- <command>` to select the repo’s pinned tools.

Read Node from `.node-version` and pnpm from `package.json#packageManager`; `mise.toml` reads these pins rather than duplicating them. npm repos use npm bundled with Node. Preserve the repo's versions and package manager. Keep locally built CLI entrypoints in a version-independent PATH directory so switching Node does not hide `zap` or `fm`.



## Validation

Run the applicable configured checks, tests and builds; use `zap task check`, `zap task test` and `zap task build` where available. Run focused checks and follow repo-specific validation instructions; report checks that could not run.



## Scripts

Write repo scripts in TypeScript in the package that owns the behaviour, or `packages/scripts` when there is no natural owner, and include them in normal lint and typecheck checks. Expose each script as a thin Zap task that invokes it with `tsx` (for example, `zap t somemigration` runs `packages/scripts/somemigration.ts`); keep CI callers aligned when moving scripts.



## Documentation

Keep repo-specific documentation in `docs/` and update it with behavior changes. Follow the repo's own instructions for any Forum sync mapping; coding standards are skills, and extension setup is read from Forum.

### Documentation layout

This repo's docs live under `docs/` with a fixed layout — keep to it:

- **Root = repo surface.** Only top-level, act-on-it files belong at the root
  of `docs/`: `README.md`, `STORY.md`, the task board (`*.board.json`), and any
  studies/positioning you want at eye level. Don't drop loose docs here.
- **`docs/internals/` = this repo's own docs.** Every system/engineering doc —
  feature docs, architecture notes, setup runbooks, how-things-work explainers —
  lives here. When you write a doc about how something works, it goes in
  `docs/internals/`, never loose at the root.
- **Shared standards and extensions** live outside the repo: standards are the
  `fssstack-*` skills, and extensions are read from `mp-lb/stackforge` (under
  `shared/fssstack/extensions/`).
- **`docs/public/`** *(libraries only)* — the opt-in published surface the docs
  site renders (see the `fssstack-libraries` skill). Everything else in `docs/` is
  unpublished by default.

The repo documentation block states whether `docs/` syncs to a dedicated
Forum store. Do not copy shared standards or extensions into it.



## Frontend

Use shadcn/ui consistently for supported UI patterns. Reuse installed components before creating anything new; when a suitable component is missing, install it through the CLI rather than hand-building a substitute. Use the existing `cn` utility for conditional classes.

Run these commands from the frontend package containing `components.json`:

```sh
pnpm dlx shadcn@latest list @shadcn
pnpm dlx shadcn@latest search @shadcn -q dialog
pnpm dlx shadcn@latest add dialog
```

`components.json` defines component aliases and the theme CSS location; resolve its `aliases.ui` through the app's TypeScript aliases to find installed components. Review existing files before installation and preserve local customizations; do not blindly use `--overwrite`.

Use the shared theme tokens and existing component variants for colors, typography, spacing and radii. UI consistency takes priority over making one screen look different. Do not override theme-owned styles in individual components without a concrete reason; make intentional design-system changes at the shared theme or component level.

CLI reference: https://ui.shadcn.com/docs/cli.

### Loading UI

Use Shad's `FullScreenLoading` and dot-matrix loader for full-screen application/session readiness and root Suspense gates. Keep inline loaders inline and preserve the repo theme. Electron offline recovery must use packaged assets, independently of the hosted frontend.

Read `fm read shared/fssstack/extensions/shad/README.md --store mp-lb/stackforge` for registry installation and verification.



## Desktop application

This project uses Electron. Keep main-process, preload and renderer responsibilities separate. Preserve `nodeIntegration: false`, `contextIsolation: true`, and sandboxing; expose narrow validated preload APIs instead of raw IPC.

The window loads the bundled renderer from `dist/renderer` when packaged, and `DESKTOP_DEV_URL` (the renderer's Vite dev server, set in `.env.local`) in development. There is no hosted frontend, so no offline recovery page is needed. The default Zap profile runs the app in a browser (see Local development); the `desktop` profile (`zap --profile desktop up`) runs a local Electron dev build instead. A source build does not refresh an already packaged app: use the configured packaging task and verify the packaged result.

Local unsigned packaging, signing and release distribution are different operations. Follow the project's delivery instructions for releases, authentication handoff, offline recovery and updates.

Setup and updates: `fm read shared/fssstack/extensions/electron/README.md --store mp-lb/stackforge`.

Preserve the configured Electron Kit integration: window state, renderer-failure reload, `keepWindowAvailable` and the update feed in `apps/desktop/src/setupUpdates.ts`. See `fm read shared/fssstack/extensions/electron/integration.md --store mp-lb/stackforge`. When ArcNet is installed, activate its desktop release capability as part of Electron setup: `fm read shared/arcnet/desktop-releases.md --store mp-lb/stackforge`. Preserve release holds and custom workflows.


### Dev builds

Anything run from a checkout (`app.isPackaged` false) is a dev build. `apps/desktop/src/devBuild/` gives it its own identity before the app is ready, so it runs beside the installed release without sharing state or a dock entry:

- app name `simplkode dev` (`simplkode dev (<instance>)` for other Zap instances) and its own `userData` folder;
- window title `<name> · <branch>`, the amber DEV icon from `apps/desktop/dev-assets/` (not packaged), and a DEV badge in the toolbar;
- a separate taskbar identity: on Linux it sets the Wayland app id / window class to `simplkode-dev[-<instance>]` and writes a hidden matching entry to `~/.local/share/applications/` so the dock shows the dev icon; on Windows it sets its own AppUserModelID; on macOS it sets the dock icon;
- updates are off (Electron Kit skips checks when unpackaged, and the dialog says so).

Main passes the build identity (`buildInfoSchema` in `packages/core`) to the sandboxed preload as a command-line argument; the preload exposes it as `window.simplkode.build`.

### Releases

ArcNet's managed `.github/workflows/release-desktop.yaml` builds signed and notarized macOS arm64 (DMG/ZIP), Linux x64 (DEB/RPM) and Windows x64 (NSIS) installers on pushes to `main` that change the desktop app or anything it bundles (its workspace dependencies, including `apps/renderer`, plus the root toolchain files); other pushes skip the build. Manual dispatch with `force` releases regardless. It publishes tag `simplkode-desktop-v<version>` to `mp-lb/releases` and updates the feed at `https://raw.githubusercontent.com/mp-lb/releases/main/feeds/simplkode/`, which `apps/desktop/src/setupUpdates.ts` uses. Do not bump the version for releases: ArcNet adds the workflow run number to the patch in `apps/desktop/package.json#version` (so `0.1.2` in run 15 releases `0.1.17`); change only major or minor there. A newer push replaces a queued release. The landing page reads `feeds/simplkode/release.json` through `apps/landing-page/lib/getDesktopDownloads.ts`. Verify with `pnpm exec arcnet desktop verify --repository mp-lb/releases --tag <tag> --linux --windows`.

## Local development

There is no local dev instance to keep running. The normal loop is: make changes, validate them, commit and push to `main`. Every push releases the desktop app (see Releases), and the installed simplkode offers the update. That is how changes reach the user.

### Browser development

`zap up` runs simplkode in a browser: the `server` service (`apps/server/scripts/dev/serveBrowserDev.ts`) and the renderer's Vite server. Open the Zap homepage. Without Electron, the renderer uses a stand-in bridge (`apps/renderer/src/browserDev/`) that connects to that server and signs in with `VITE_SIMPLKODE_DEV_AUTH_TOKEN`, a random local secret in the ignored `.env` (`zap task dev-token` creates it; `setup` and `worktree-setup` run it). The token stops other web pages from driving the local server, which runs agents. Chats live in `~/Documents/simplkode dev` (`simplkode dev (<instance>)` for other Zap instances). Renderer changes hot-reload; server changes need `zap restart server`. Neither touches the installed app.

The Electron dev build still exists (`zap --profile desktop up`, sharing that data folder), but don't start it unless the user asks, and never alongside `server`: both would lock the same data.

### Test against your own server

For automated checks, start a throwaway server with `apps/server/scripts/dev/startDevServer.ts` (a temporary home and its own port), as the end-to-end checks do: `pnpm --filter @mp-lb/simplkode-server e2e`, narrowed with `E2E_SCENARIOS`.

### Other agents share this checkout

Several agents may work in this checkout at once. Commit only your own files (`git commit -- <paths>`), leave others' uncommitted work alone, and `git pull --rebase --autostash` before pushing.

<!-- arcnet -->

## ArcNet

This repo uses ArcNet. `.arcnet/arcnet.yaml` records its configured sources, consumers and selected deployment services. Read that configuration and the repo’s delivery instructions before changing infrastructure. Minimal installations may only manage secrets/variables; do not assume an application is deployed.

Keep deployment build paths, runtime entrypoints, health settings and domains aligned with the actual applications. Local databases are not automatically deployment services. Verify the relevant workflow and runtime result after delivery.

Setup and updates: `fm read shared/fssstack/extensions/arcnet/README.md --store mp-lb/stackforge` and `fm read arcnet-setup/setup.md --store mp-lb/stackforge`.

## ArcNet secrets and variables

Read `.arcnet/arcnet.yaml` for the actual Forum sources and configured consumers. Source values live in those stores; encrypted snapshots under `.arcnet/secrets/` are committed. GitHub repository secrets contain CI decryption keys, not the plaintext source values.

After changing sources, run `arcnet secrets sync` or `arcnet variables sync` as appropriate and commit refreshed snapshots. Use `arcnet env check --password` for local validation and `arcnet env run --consumer <name> -- <command>` for a configured consumer. Keep plaintext, passwords and decryption keys out of context and Git.

These delivery sources are distinct from local `.env` secrets and `.env.local` non-secret defaults where the repo uses those files.

## Desktop releases

Desktop release support is available even when this repo has no Electron app. The managed desktop workflow is installed during setup and skips when no app exists; do not add signing consumers to ordinary validation merely for readiness. When adding Electron, follow `fm read shared/arcnet/desktop-releases.md --store mp-lb/stackforge` for app metadata and release credentials; the existing workflow discovers the app at runtime and, on each push to `main`, releases it when its installer inputs changed, versioned from the run number. Every desktop app uses this managed workflow; when adopting ArcNet with an existing desktop app, replace its custom release workflow. Desktop releases do not require hosted services. Electron Kit and the FSS Stack extension own runtime integration.



## Delivery

Push `main` to run the configured delivery workflows for applications and packages. Check GitHub Actions and follow any repo-specific release exceptions. A new Cloud Run custom domain gets its HTTPS certificate 15–60 minutes after the first deploy; until then connections to it fail, which is expected.



## Secrets and variables

ArcNet configuration lives in `.arcnet/arcnet.yaml`. Encrypted secret sources are Forum files in `mp-lb/mp-lb`: shared `/admin/standard-secrets.json.enc` and project `/repos/simplkode/secrets.json.enc`. Non-secret variables come from `/admin/standard-variables.json` and `/repos/simplkode/variables.json`; project values override standard ones.

The repository commits encrypted snapshots in `.arcnet/secrets/` and variable snapshots in `.arcnet/variables/`. GitHub holds only the decryption keys (`ARCNET_STANDARD_SECRETS_KEY`, `ARCNET_PROJECT_SECRETS_KEY`). After a source changes in Forum, refresh snapshots with `pnpm exec arcnet secrets sync` or `pnpm exec arcnet variables sync` and commit them.

Consumers in `.arcnet/arcnet.yaml`: `deploy` (Vercel and Cloudflare tokens for the landing page), `desktop` (macOS signing and notarization) and `desktopRelease` (publishing to `mp-lb/releases`). Validate locally with `pnpm exec arcnet env check --password` and run a command with selected values using `pnpm exec arcnet env run --consumer <name> -- <command>`.

These are deployment and release secrets. Local development needs none: `.env.local` holds committed non-secret defaults and the ignored `.env` holds machine-local overrides. Never commit plaintext secrets or print their values.
