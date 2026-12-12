## Desktop application

This project uses Electron. Keep main-process, preload and renderer responsibilities separate. Preserve `nodeIntegration: false`, `contextIsolation: true`, and sandboxing; expose narrow validated preload APIs instead of raw IPC.

The window loads the bundled renderer from `dist/renderer` when packaged, and `DESKTOP_DEV_URL` (the renderer's Vite dev server, set in `.env.local`) in development. There is no hosted frontend, so no offline recovery page is needed. The default Zap profile runs the app in a browser (see Local development); the `desktop` profile (`zap --profile desktop up`) runs a local Electron dev build instead. A source build does not refresh an already packaged app: use the configured packaging task and verify the packaged result.

Local unsigned packaging, signing and release distribution are different operations. Follow the project's delivery instructions for releases, authentication handoff, offline recovery and updates.

Setup and updates: `fm read extensions/electron/README.md --store mp-lb/fssstack`.

Preserve the configured Electron Kit integration: window state, renderer-failure reload, `keepWindowAvailable` and the update feed in `apps/desktop/src/setupUpdates.ts`. See `fm read extensions/electron/integration.md --store mp-lb/fssstack`. When ArcNet is installed, activate its desktop release capability as part of Electron setup: `fm read desktop-releases.md --store mp-lb/arcnet`. Preserve release holds and custom workflows.


### Dev builds

Anything run from a checkout (`app.isPackaged` false) is a dev build. `apps/desktop/src/devBuild/` gives it its own identity before the app is ready, so it runs beside the installed release without sharing state or a dock entry:

- app name `simplkode dev` (`simplkode dev (<instance>)` for other Zap instances) and its own `userData` folder;
- window title `<name> · <branch>`, the amber DEV icon from `apps/desktop/dev-assets/` (not packaged), and a DEV badge in the toolbar;
- a separate taskbar identity: on Linux it sets the Wayland app id / window class to `simplkode-dev[-<instance>]` and writes a hidden matching entry to `~/.local/share/applications/` so the dock shows the dev icon; on Windows it sets its own AppUserModelID; on macOS it sets the dock icon;
- updates are off (Electron Kit skips checks when unpackaged, and the dialog says so).

Main passes the build identity (`buildInfoSchema` in `packages/core`) to the sandboxed preload as a command-line argument; the preload exposes it as `window.simplkode.build`.

### Releases

ArcNet's managed `.github/workflows/release-desktop.yaml` builds signed and notarized macOS installers for Apple Silicon and Intel (DMG/ZIP), Linux DEB, signed RPM and AppImage packages for x64 and arm64, and Windows x64 (NSIS) installers on pushes to `main` that change the desktop app or anything it bundles (its workspace dependencies, including `apps/renderer`, plus the root toolchain files); other pushes skip the build. Manual dispatch with `force` releases regardless. It publishes tag `simplkode-desktop-v<version>` to `mp-lb/releases` and updates the feed at `https://raw.githubusercontent.com/mp-lb/releases/main/feeds/simplkode/`, which `apps/desktop/src/setupUpdates.ts` uses. Do not bump the version for releases: ArcNet adds the workflow run number to the patch in `apps/desktop/package.json#version` (so `0.1.2` in run 15 releases `0.1.17`); change only major or minor there. A newer push replaces a queued release. The landing page reads `feeds/simplkode/release.json` through `apps/landing-page/lib/downloads/getDesktopDownloads.ts`, offering every installer in `arcnetDesktopInstallers` that the release has and recommending the one for the visitor's OS, chip and distro. Verify with `pnpm exec arcnet desktop verify --repository mp-lb/releases --tag <tag> --linux --windows`.
