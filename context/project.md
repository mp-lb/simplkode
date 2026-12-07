## Project

Simplcode 🎼 is a coding agent orchestrator, shipped as an Electron desktop app. It is a pnpm workspace: applications live in `apps/`, shared packages in `packages/`, and shared tooling config in `etc/`.

- `apps/desktop` (`@mp-lb/simplcode-desktop`): Electron main process and sandboxed preload. Orchestration and anything needing Node or the OS runs here. Its build bundles `apps/renderer` into `dist/renderer`.
- `apps/renderer` (`@mp-lb/simplcode-renderer`): React + Vite + shadcn UI loaded by the desktop window. It also builds the remote control phone page (`phone.html`, `src/phone`: the same screens over a relay, see [docs/internals/remote-control.md](docs/internals/remote-control.md)); otherwise it is not deployed as a website. It reaches the main process through the `window.simplcode` preload bridge, and the local server only through the sessions interface (`packages/sessions`). `src/sessions` holds the session screens.
- `apps/landing-page` (`@mp-lb/simplcode-landing-page`): Next.js marketing and download page.
- `apps/cli` (`@mp-lb/simplcode-cli`): the `simplcode` command line, which drives the running app through its app calls (`simplcode repos export|import`). `zap task cli-link` builds it and links it into `~/.local/bin`. See [docs/internals/cli.md](docs/internals/cli.md).
- `packages/core` (`@mp-lb/simplcode-core`): domain logic and Zod schemas shared by main and renderer.
- `packages/account` (`@mp-lb/simplcode-account`): MAP Lab accounts (Clerk's MAP Lab application, as an OAuth client), shared by the desktop app, the phone page and the remote relay.
- `packages/sessions` (`@mp-lb/simplcode-sessions`): Simplcode's sessions interface, the one way clients start, drive and watch chat sessions. Clients never use the ported T3 Code packages, except the feed's `watchFeed` stream, which carries the engine's own types (see the T3 port doc); `apps/server/src/sessions` is the only code that touches both. See [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md).
- `packages/app` (`@mp-lb/simplcode-app`): the app's own calls beside the sessions interface, for what the app knows about sessions that sessions don't (snoozes, archive). `apps/server/src/app` serves them. See [docs/internals/app.md](docs/internals/app.md).
- `packages/system` (`@mp-lb/simplcode-system`): this machine, done the right way on each OS (running commands, finding programs, opening browsers, folders and terminals); anything it can't do on an OS fails as `unsupported_platform`.
- `packages/integration-core` (`@mp-lb/simplcode-integration-core`): the contract for the integration center's drivers, which install and connect what Simplcode works with (each provider's in its package's `setup` entry). See [docs/internals/integrations.md](docs/internals/integrations.md).
- `apps/server/src/importers/t3` and `apps/renderer/src/importers/t3`: importing chats from T3 Code, kept apart from the rest of the app (see the same doc).
- `packages/contracts` (`@mp-lb/simplcode-contracts`): session contracts ported from T3 Code (Effect Schema). See [docs/internals/t3-port.md](docs/internals/t3-port.md).
- `apps/server`, `packages/shared` and the other ported packages: T3 Code's chat engine (orchestration, persistence and the generic provider plumbing), ported as described in [docs/internals/t3-port.md](docs/internals/t3-port.md). The desktop app runs `apps/server` as a local child process; clients reach it only through the sessions interface.
- `packages/provider-core` (`@mp-lb/simplcode-provider-core`): the provider contract every provider implements, and the helpers providers share. `packages/provider-claude`, `packages/provider-opencode` and `packages/provider-antigravity` each implement it for one harness, and never import from `apps/server`; Antigravity builds on the shared ACP packages (`packages/provider-acp`, `packages/effect-acp`). See [docs/internals/providers/README.md](docs/internals/providers/README.md).

Simplcode's own data never leaves the computer: there is no hosted backend for chats. The one sign-in is the optional MAP Lab account for remote control (`packages/account`, see [docs/internals/remote-control.md](docs/internals/remote-control.md)). The local server keeps chats in `~/Documents/Simplcode` (`~/Documents/Simplcode Dev` for dev builds): the engine's SQLite database and one folder per chat. See [Where state lives](docs/internals/sessions-interface.md#where-state-lives).

Run `zap up` to start the renderer dev server and the Electron window (default profile). `zap --profile landing up` runs the landing page. `zap task desktop-package` builds an unsigned local package for the host OS.

On Linux hosts that restrict unprivileged user namespaces (Ubuntu 24+), the unpackaged Electron binary cannot start its Chromium sandbox. Set `ELECTRON_DISABLE_SANDBOX=1` in your local, uncommitted `.env` for development only. Never disable sandboxing in code or packaged builds.

Run `pnpm deadcode` before finishing a change that removes code: it runs knip (`knip.json`: unused files, exports, types and dependencies) and then the typecheck with `--noUnusedLocals --noUnusedParameters`. Both should come back clean. `pnpm knip` runs knip alone. knip can't see unused members of a service's interface, so check callers by hand when you remove one.

To audit this project against the FSS Stack reference, follow [audit.md](../audit.md).
