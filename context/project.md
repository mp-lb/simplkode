## Project

Simplcode 🎼 is a coding agent orchestrator, shipped as an Electron desktop app. It is a pnpm workspace: applications live in `apps/`, shared packages in `packages/`, and shared tooling config in `etc/`.

- `apps/desktop` (`@mp-lb/simplcode-desktop`): Electron main process and sandboxed preload. Orchestration and anything needing Node or the OS runs here. Its build bundles `apps/renderer` into `dist/renderer`.
- `apps/renderer` (`@mp-lb/simplcode-renderer`): React + Vite + shadcn UI loaded by the desktop window. It is not deployed as a website. It talks to the main process only through the `window.simplcode` preload bridge (`src/DesktopBridge.ts`).
- `apps/landing-page` (`@mp-lb/simplcode-landing-page`): Next.js marketing and download page.
- `packages/core` (`@mp-lb/simplcode-core`): domain logic and Zod schemas shared by main and renderer.
- `packages/contracts` (`@mp-lb/simplcode-contracts`): session contracts ported from T3 Code (Effect Schema). See [docs/internals/t3-port.md](docs/internals/t3-port.md).
- `packages/interim-provider-core` (`@mp-lb/simplcode-interim-provider-core`): the contract every agent provider implements (`AgentProvider`, normalized `AgentEvent`s).
- `packages/provider-claude` (`@mp-lb/simplcode-provider-claude`): Claude Code through the Claude Agent SDK. Future providers (Codex, Gemini, …) get their own `provider-*` package.
- `packages/session` (`@mp-lb/simplcode-session`): the core session experience: session schemas, the event reducer and `SessionManager`. Platform-neutral; hosts inject providers and a store.

The `interim-provider-core`, `provider-claude` and `session` packages are interim, and will be replaced by their T3 Code ports. How the interim version works: [docs/internals/sessions.md](docs/internals/sessions.md).

There is no backend service, database or authentication. State belongs to the desktop app on the user's machine.

Run `zap up` to start the renderer dev server and the Electron window (default profile). `zap --profile landing up` runs the landing page. `zap task desktop-package` builds an unsigned local package for the host OS.

On Linux hosts that restrict unprivileged user namespaces (Ubuntu 24+), the unpackaged Electron binary cannot start its Chromium sandbox. Set `ELECTRON_DISABLE_SANDBOX=1` in your local, uncommitted `.env` for development only. Never disable sandboxing in code or packaged builds.

To audit this project against the FSS Stack reference, follow [audit.md](../audit.md).
