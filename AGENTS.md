<!-- Standard -->

## Agent context

Agent instructions are compiled from reusable blocks in `context/`, with `context/index.md` listing the blocks in order. This keeps shared and project-specific instructions easy to maintain.

Edit the blocks and index in `context/`. Run `zap task context-build` when you want to regenerate `AGENTS.md` and `CLAUDE.md`, and commit both outputs together. Shared context updates do not require downstream projects to recompile: the committed files remain the project’s chosen snapshot until it opts into a refresh. New projects compile once during setup.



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

Simplcode 🎼 is a coding agent orchestrator, shipped as an Electron desktop app. It is a pnpm workspace: applications live in `apps/`, shared packages in `packages/`, and shared tooling config in `etc/`.

- `apps/desktop` (`@mp-lb/simplcode-desktop`): Electron main process and sandboxed preload. Orchestration and anything needing Node or the OS runs here. Its build bundles `apps/renderer` into `dist/renderer`.
- `apps/renderer` (`@mp-lb/simplcode-renderer`): React + Vite + shadcn UI loaded by the desktop window. It is not deployed as a website. It reaches the main process through the `window.simplcode` preload bridge, and the local server only through the sessions interface (`packages/sessions`). `src/sessions` holds the session screens.
- `apps/landing-page` (`@mp-lb/simplcode-landing-page`): Next.js marketing and download page.
- `packages/core` (`@mp-lb/simplcode-core`): domain logic and Zod schemas shared by main and renderer.
- `packages/sessions` (`@mp-lb/simplcode-sessions`): Simplcode's sessions interface, the one way clients start, drive and watch chat sessions. Clients never use the ported T3 Code packages; `apps/server/src/sessions` is the only code that touches both. See [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md).
- `packages/app` (`@mp-lb/simplcode-app`): the app's own calls beside the sessions interface, for what the app knows about sessions that sessions don't (snoozes, archive). `apps/server/src/app` serves them. See [docs/internals/app.md](docs/internals/app.md).
- `apps/server/src/importers/t3` and `apps/renderer/src/importers/t3`: importing chats from T3 Code, kept apart from the rest of the app (see the same doc).
- `packages/contracts` (`@mp-lb/simplcode-contracts`): session contracts ported from T3 Code (Effect Schema). See [docs/internals/t3-port.md](docs/internals/t3-port.md).
- `apps/server`, `packages/shared` and the other ported packages: T3 Code's chat engine (orchestration, persistence and the generic provider plumbing), ported as described in [docs/internals/t3-port.md](docs/internals/t3-port.md). The desktop app runs `apps/server` as a local child process; clients reach it only through the sessions interface.
- `packages/provider-core` (`@mp-lb/simplcode-provider-core`): the provider contract every provider implements, and the helpers providers share. `packages/provider-claude`, `packages/provider-opencode` and `packages/provider-antigravity` each implement it for one harness, and never import from `apps/server`; Antigravity builds on the shared ACP packages (`packages/provider-acp`, `packages/effect-acp`). See [docs/internals/providers/README.md](docs/internals/providers/README.md).

There is no hosted backend or authentication. The local server keeps chats in `~/Documents/Simplcode` (`~/Documents/Simplcode Dev` for dev builds): the engine's SQLite database and one folder per chat. See [Where state lives](docs/internals/sessions-interface.md#where-state-lives).

Run `zap up` to start the renderer dev server and the Electron window (default profile). `zap --profile landing up` runs the landing page. `zap task desktop-package` builds an unsigned local package for the host OS.

On Linux hosts that restrict unprivileged user namespaces (Ubuntu 24+), the unpackaged Electron binary cannot start its Chromium sandbox. Set `ELECTRON_DISABLE_SANDBOX=1` in your local, uncommitted `.env` for development only. Never disable sandboxing in code or packaged builds.

Run `pnpm deadcode` before finishing a change that removes code: it runs knip (`knip.json`: unused files, exports, types and dependencies) and then the typecheck with `--noUnusedLocals --noUnusedParameters`. Both should come back clean. `pnpm knip` runs knip alone. knip can't see unused members of a service's interface, so check callers by hand when you remove one.

To audit this project against the FSS Stack reference, follow [audit.md](../audit.md).

## Based on T3 Code

Simplcode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it.

Think of Simplcode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**Port the engine, seal it behind the sessions interface.** T3 Code's engine (contracts, orchestration, provider adapters, persistence) is copied rather than rewritten, and lives only inside the server. Everything users and clients see is Simplcode's own and goes through the sessions interface (`packages/sessions`, see [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md)). No T3 type or concept may cross it: `apps/server/src/sessions` is the one place that translates.

**A session is an agent, not a project.** Sessions have no project, repository or branch, only optional working folders (any number, none primary), and the orchestrator doesn't do git, worktrees or diffs: agents do that themselves when told. Undo comes from the harness (Claude's file checkpoints), never from git or Simplcode's own snapshots. Prefer leaning on what a harness does natively over building a feature for every provider; fewer features on some providers is an accepted trade-off. Don't build project-scoped settings, navigation or UI. The decisions behind this are in [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md#decisions).

Port with `zap t t3port -- <command>` and follow [docs/internals/t3-port.md](docs/internals/t3-port.md): copy files with the tool (never by hand), don't restyle ported files, mark changed files `modified`, and cut unwanted features together with their call sites rather than stubbing them.

## Standards and extensions

When asked to “read the xyz standard”, list the available standards with `fm ls standards --store mp-lb/fssstack`, then read the matching file with `fm read standards/<file>.md --store mp-lb/fssstack`. Read the relevant guidance before changing the corresponding code; do not guess a filename when the match is unclear.

Discover extensions with `fm ls extensions --store mp-lb/fssstack`, then read `fm read extensions/<extension>/README.md --store mp-lb/fssstack` for setup or updates. Follow the installed project's configuration and preserve its specific behavior.

Read guidance remotely as needed. Do not create a project Forum store or `.forum/` documentation sync configuration, or install local mirrors of standards, extensions, skills or examples. Keep project-specific documentation in `docs/`.


## Development

Use Zapper for processes and tasks: `zap status`, `zap up`, `zap logs <service> --no-follow`, and `zap task <task>`. Inspect the existing stack before starting another copy. Services and tasks that need environment variables must receive Zapper's resolved environment.

Keep service names, dynamic ports and task commands in `zap.yaml`; do not hardcode development ports. Non-secret defaults live in `.env.local`; secrets belong in ignored `.env` or the configured secret source. Never put secret values in context.

The canonical tool versions are `.node-version` and `package.json#packageManager`; preserve them when changing local tooling or CI.

### Local tool versions

Mise is the base layer: it selects Node and the package manager. Zapper runs tasks and services on top of those tools. Run `mise trust` and `mise install` for checkout setup. With mise’s shell integration or shims configured, run commands normally, such as `zap task <task>`. Otherwise use `mise exec -- <command>` to select the project’s pinned tools.

Read Node from `.node-version` and pnpm from `package.json#packageManager`; `mise.toml` reads these pins rather than duplicating them. npm projects use npm bundled with Node. Preserve the project's versions and package manager. Keep locally built CLI entrypoints in a version-independent PATH directory so switching Node does not hide `zap` or `fm`.


## Validation

Run the applicable configured checks, tests and builds; use `zap task check`, `zap task test` and `zap task build` where available. Run focused checks and follow project-specific validation instructions; report checks that could not run.


## Scripts

Write project scripts in TypeScript in the package that owns the behaviour, or `packages/scripts` when there is no natural owner, and include them in normal lint and typecheck checks. Expose each script as a thin Zap task that invokes it with `tsx` (for example, `zap t somemigration` runs `packages/scripts/somemigration.ts`); keep CI callers aligned when moving scripts.


## Documentation

Keep project-specific documentation in `docs/` and update it with behavior changes. Follow the project's own instructions for any Forum sync mapping; read shared standards and extension setup from their Forum stores.

### Documentation layout

This project's docs live under `docs/` with a fixed layout — keep to it:

- **Root = project surface.** Only top-level, act-on-it files belong at the root
  of `docs/`: `README.md`, `STORY.md`, the task board (`*.board.json`), and any
  studies/positioning you want at eye level. Don't drop loose docs here.
- **`docs/internals/` = this project's own docs.** Every system/engineering doc —
  feature docs, architecture notes, setup runbooks, how-things-work explainers —
  lives here. When you write a doc about how something works, it goes in
  `docs/internals/`, never loose at the root.
- **Shared standards and extensions** live in Forum. Read them directly from
  `mp-lb/fssstack` (under `standards/` and `extensions/`).
- **`docs/public/`** *(libraries only)* — the opt-in published surface the docs
  site renders (see `fm read standards/libs.md --store mp-lb/fssstack`). Everything else in `docs/` is
  unpublished by default.

The project documentation block states whether `docs/` syncs to a dedicated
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

When the Shad augmentation is installed, use its `FullScreenLoading` and dot-matrix loader for full-screen application/session readiness and root Suspense gates. Keep inline loaders inline and preserve the project theme. Electron offline recovery must use packaged assets, independently of the hosted frontend.

Read `fm read shad.md --store mp-lb/augmentations` for registry installation and verification.


## Desktop application

This project uses Electron. Keep main-process, preload and renderer responsibilities separate. Preserve `nodeIntegration: false`, `contextIsolation: true`, and sandboxing; expose narrow validated preload APIs instead of raw IPC.

The window loads the bundled renderer from `dist/renderer` when packaged, and `DESKTOP_DEV_URL` (the renderer's Vite dev server, set in `.env.local`) in development. There is no hosted frontend, so no offline recovery page is needed. The default Zap profile runs only the renderer; the `desktop` profile (`zap --profile desktop up`) also runs a local Electron dev build. A source build does not refresh an already packaged app: use the configured packaging task and verify the packaged result.

Local unsigned packaging, signing and release distribution are different operations. Follow the project's delivery instructions for releases, authentication handoff, offline recovery and updates.

Setup and updates: `fm read extensions/electron/README.md --store mp-lb/fssstack`.

Preserve the configured Electron Kit integration: window state, renderer-failure reload, `keepWindowAvailable` and the update feed in `apps/desktop/src/setupUpdates.ts`. See `fm read extensions/electron/integration.md --store mp-lb/fssstack`. When ArcNet is installed, activate its desktop release capability as part of Electron setup: `fm read desktop-releases.md --store mp-lb/arcnet`. Preserve release holds and custom workflows.


### Dev builds

Anything run from a checkout (`app.isPackaged` false) is a dev build. `apps/desktop/src/devBuild/` gives it its own identity before the app is ready, so it runs beside the installed release without sharing state or a dock entry:

- app name `Simplcode Dev` (`Simplcode Dev (<instance>)` for other Zap instances) and its own `userData` folder;
- window title `<name> · <branch>`, the amber DEV icon from `apps/desktop/dev-assets/` (not packaged), and a DEV badge in the toolbar;
- a separate taskbar identity: on Linux it sets the Wayland app id / window class to `simplcode-dev[-<instance>]` and writes a hidden matching entry to `~/.local/share/applications/` so the dock shows the dev icon; on Windows it sets its own AppUserModelID; on macOS it sets the dock icon;
- updates are off (Electron Kit skips checks when unpackaged, and the dialog says so).

Main passes the build identity (`buildInfoSchema` in `packages/core`) to the sandboxed preload as a command-line argument; the preload exposes it as `window.simplcode.build`.

### Releases

ArcNet's managed `.github/workflows/release-desktop.yaml` builds signed and notarized macOS arm64 (DMG/ZIP), Linux x64 (DEB/RPM) and Windows x64 (NSIS) installers on every push to `main` (manual dispatch also works). It publishes tag `simplcode-desktop-v<version>` to `mp-lb/releases` and updates the feed at `https://raw.githubusercontent.com/mp-lb/releases/main/feeds/simplcode/`, which `apps/desktop/src/setupUpdates.ts` uses. Do not bump the version for releases: ArcNet adds the workflow run number to the patch in `apps/desktop/package.json#version` (so `0.1.2` in run 15 releases `0.1.17`); change only major or minor there. A newer push replaces a queued release. The landing page reads `feeds/simplcode/release.json` through `apps/landing-page/lib/getDesktopDownloads.ts`. Verify with `pnpm exec arcnet desktop verify --repository mp-lb/releases --tag <tag> --linux --windows`.

## Local development

Assume the installed (production) Simplcode is running separately, and that the user, and often you, work inside an app: the installed one, or the dev build. The dev build is the default Zap profile (`renderer` and `desktop` services). It runs beside the installed app with its own data: chats in `~/Documents/Simplcode Dev`, logs and settings in `~/.config/Simplcode Dev`. Dev changes never reach the installed app until a desktop release (see Delivery).

### You may be running inside the dev app

If your chat lives in the dev app, its server runs you. Restarting the `desktop` service restarts that server and your own process, and the chats of any other agents in it. A chat cut off by a restart carries on when the user sends another message, so a restart is acceptable, but keep them rare and deliberate.

- **Renderer (UI) changes hot-reload.** They need no restart. If the window looks stale after new files appear, Vite served a stale module: `zap restart renderer`. If the window is still stuck, it needs a `desktop` restart.
- **Server, main-process, preload and migration changes need `zap restart desktop`.** Do it as the last step of your turn, delayed so your reply finishes first, and tell the user:
  `setsid nohup sh -c 'sleep 45; cd <repo> && zap restart desktop' >/dev/null 2>&1 </dev/null &`
- **Never wipe the dev data** (`~/Documents/Simplcode Dev`) without asking: chats live there, possibly the one you're in.

### If the dev app shows no chats

The chats are almost never gone: they're in `~/Documents/Simplcode Dev/state.sqlite`. Read `zap logs desktop --no-follow` and look for one of two causes.

- **`ServerAlreadyRunningError`, then `The local server exited (code 78)`.** A server left behind by an earlier window still holds the data lock. The window stops its server only when it quits cleanly (`before-quit`). When the window dies some other way, such as a logout dropping its Wayland connection or a crash, the server keeps running. zap then respawns the window, and every new one fails against that lock. Quitting the window doesn't help while that server lives. Fix: stop every dev server, then restart, delayed as above:
  `setsid nohup sh -c "sleep 45; pkill -f 'apps/server/src/simplcode/main[.]ts'; cd <repo> && zap restart desktop" >/dev/null 2>&1 </dev/null &`
- **The server runs, but the sidebar is empty.** Usually the renderer hot-reloaded schema changes that the running server doesn't have yet. The other cause is a new migration that failed (look for `SqlError`); fix the migration first. Fix: `zap restart desktop`, delayed as above.

### Moving chats to the installed app

The installed app keeps its own chats in `~/Documents/Simplcode`. Don't move the dev data folder there: each chat's working folder is inside it, and Claude files its transcript by that path, so moved chats can't resume. Move chats one at a time instead: `pnpm --filter @mp-lb/simplcode-server move-dev-chats` lists the dev app's chats, and `move-dev-chats <id> ...` imports those into the installed app with their tags, notes and pin (quit the installed app first; the dev app is only read). It skips chats that are running, and moving one again replaces the earlier copy.

### Test against your own server

Don't test against the dev app. Start your own server with `apps/server/scripts/dev/startDevServer.ts` (a temporary home and its own port), and point a browser (`agent-browser start`) at the renderer's dev server with a stand-in `window.simplcode` bridge (`build`, `server`, `updater` and `titleBar`). The end-to-end checks do the same: `pnpm --filter @mp-lb/simplcode-server e2e`, narrowed with `E2E_SCENARIOS`.

### Other agents share this checkout

Several agents may work in this checkout at once. Commit only your own files (`git commit -- <paths>`), leave others' uncommitted work alone, and `git pull --rebase --autostash` before pushing.

<!-- arcnet -->

## ArcNet

This project uses ArcNet. `.arcnet/arcnet.yaml` records its configured sources, consumers and selected deployment services. Read that configuration and the project’s delivery instructions before changing infrastructure. Minimal installations may only manage secrets/variables; do not assume an application is deployed.

Keep deployment build paths, runtime entrypoints, health settings and domains aligned with the actual applications. Local databases are not automatically deployment services. Verify the relevant workflow and runtime result after delivery.

Setup and updates: `fm read extensions/arcnet/README.md --store mp-lb/fssstack` and `fm read SETUP.md --store mp-lb/arcnet`.

## ArcNet secrets and variables

Read `.arcnet/arcnet.yaml` for the actual Forum sources and configured consumers. Source values live in those stores; encrypted snapshots under `.arcnet/secrets/` are committed. GitHub repository secrets contain CI decryption keys, not the plaintext source values.

After changing sources, run `arcnet secrets sync` or `arcnet variables sync` as appropriate and commit refreshed snapshots. Use `arcnet env check --password` for local validation and `arcnet env run --consumer <name> -- <command>` for a configured consumer. Keep plaintext, passwords and decryption keys out of context and Git.

These delivery sources are distinct from local `.env` secrets and `.env.local` non-secret defaults where the project uses those files.

## Desktop releases

Desktop release support is available even when this project has no Electron app. The managed desktop workflow is installed during setup and skips when no app exists; do not add signing consumers to ordinary validation merely for readiness. When adding Electron, follow `fm read desktop-releases.md --store mp-lb/arcnet` for app metadata and release credentials; the existing workflow discovers the app at runtime and releases it on every push to `main`, versioned from the run number. When adopting ArcNet with an existing desktop app, preserve its custom release workflow. Desktop releases do not require hosted services. Electron Kit and the FSS Stack extension own runtime integration.


## Delivery

Push `main` to run the configured delivery workflows for applications and packages. Check GitHub Actions and follow any project-specific release exceptions.


## Secrets and variables

ArcNet configuration lives in `.arcnet/arcnet.yaml`. Encrypted secret sources are Forum files in `mp-lb/mp-lb`: shared `/admin/standard-secrets.json.enc` and project `/projects/simplcode/secrets.json.enc`. Non-secret variables come from `/admin/standard-variables.json` and `/projects/simplcode/variables.json`; project values override standard ones.

The repository commits encrypted snapshots in `.arcnet/secrets/` and variable snapshots in `.arcnet/variables/`. GitHub holds only the decryption keys (`ARCNET_STANDARD_SECRETS_KEY`, `ARCNET_PROJECT_SECRETS_KEY`). After a source changes in Forum, refresh snapshots with `pnpm exec arcnet secrets sync` or `pnpm exec arcnet variables sync` and commit them.

Consumers in `.arcnet/arcnet.yaml`: `deploy` (Vercel and Cloudflare tokens for the landing page), `desktop` (macOS signing and notarization) and `desktopRelease` (publishing to `mp-lb/releases`). Validate locally with `pnpm exec arcnet env check --password` and run a command with selected values using `pnpm exec arcnet env run --consumer <name> -- <command>`.

These are deployment and release secrets. Local development needs none: `.env.local` holds committed non-secret defaults and the ignored `.env` holds machine-local overrides. Never commit plaintext secrets or print their values.
