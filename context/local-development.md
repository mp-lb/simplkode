## Local development

There is no local dev instance to keep running. The normal loop is: make changes, validate them, commit and push to `main`. Every push releases the desktop app (see Releases), and the installed Simplcode offers the update. That is how changes reach the user.

The Electron dev build still exists (`zap --profile desktop up`, with its own data in `~/Documents/Simplcode Dev`), but don't start it unless the user asks. The default Zap profile runs only the renderer's Vite server, which shows nothing useful on its own.

### Test against your own server

Start your own server with `apps/server/scripts/dev/startDevServer.ts` (a temporary home and its own port), and point a browser (`agent-browser start`) at the renderer's dev server with a stand-in `window.simplcode` bridge (`build`, `server`, `updater` and `titleBar`). The end-to-end checks do the same: `pnpm --filter @mp-lb/simplcode-server e2e`, narrowed with `E2E_SCENARIOS`.

### Moving chats from the dev build

`pnpm --filter @mp-lb/simplcode-server move-dev-chats` lists the dev build's chats, and `move-dev-chats <id> ...` imports those into the installed app (`~/Documents/Simplcode`) with their tags, notes and pin. Quit the installed app first; the dev data is only read. Don't move the dev data folder itself: chats can't resume from a moved folder.

### Other agents share this checkout

Several agents may work in this checkout at once. Commit only your own files (`git commit -- <paths>`), leave others' uncommitted work alone, and `git pull --rebase --autostash` before pushing.
