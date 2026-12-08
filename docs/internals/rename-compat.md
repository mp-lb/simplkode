# Names from before the rename

The app was called Simplcode before it became simplkode. Existing installs and setups still use the old names in a few places, so the app moves or reads them. Keep these until nobody runs a version from before the rename.

## Moved on start

`apps/desktop/src/folders/moveLegacyFolder.ts` moves a folder from its old name to its new one, before anything opens it: when only the old folder exists it's renamed and a link is left at the old path (so absolute paths saved elsewhere, such as Git's worktree records, still resolve); when both exist the new one is used and a warning is logged; when the move fails the old folder is used as it is. Names come from `appFolderNames` (`packages/core`).

- **Electron's `userData` folder** (account, server and remote control state): `<appData>/Simplcode` to `<appData>/simplkode`, and `Simplcode Dev (<instance>)` to `simplkode dev (<instance>)` for dev builds (`moveLegacyUserData.ts`, first thing in `main.ts`). Chromium creates `userData` (Crashpad and the like) before `main.ts` runs, so a new folder that holds none of the app's own entries (`account`, `server`, `remote`) doesn't count: the old folder's entries move into it, and any it already has (Chromium's caches) stay behind in the old folder.
- **The chats folder**: `~/Documents/Simplcode` to `~/Documents/simplkode` (and the dev names), in `registerBackend.ts` before the server starts.

Tools that only read these folders use the old one while only it exists: the CLI (`serverStateDir.ts`) and the dev scripts (`apps/server/scripts/dev/appFolder.ts`).

## Read as a fallback

- **Repo config**: `<repo>/.simplcode/config.yaml` is read when `.simplkode/config.yaml` is missing, and removed when the app writes the new file (`legacyRepoConfigPath.ts`).
- **Environment variables**: the server gives every `SIMPLCODE_*` and `VITE_SIMPLCODE_*` variable to its `SIMPLKODE_*` name unless that's set (`apps/server/src/simplkode/adoptLegacyEnv.ts`, imported first by the entry point). The desktop's remote control addresses, the browser dev bridge and `serveBrowserDev.ts` read the old names themselves.
- **Browser storage**: `simplcode:*` and `simplcode-*` keys move to `simplkode…` once, before any atom reads them (`apps/renderer/src/storage/`).
- **OpenCode 2.x sessions**: prompts sent as `msg_simplcode_…` still count as the app's own, and the old `simplcode` instructions entry is removed when a session first gets its instructions.

## Aliases

- The CLI still installs as `simplcode` beside `simplkode`, and warns that the old name is deprecated.

## Kept on purpose

- Electron's `appId` (`dev.mp-lb.simplcode`) and the Linux packages' name (`simplcode-desktop`), which updates depend on.
- The release feed (`feeds/simplcode/`) and tags (`simplcode-desktop-v…`), named by ArcNet from the project slug in `.arcnet/arcnet.yaml`, which stays `simplcode`.
- Stored values: the provider credential owner `"simplcode"`, ACP's `_simplcode/session-mode` and `_simplcode/empty` option ids, and remote control's key derivation labels (`simplcode-pairing-secret` and the rest), which paired phones depend on.
