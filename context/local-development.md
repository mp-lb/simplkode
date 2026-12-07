## Local development

There is no local dev instance to keep running. The normal loop is: make changes, validate them, commit and push to `main`. Every push releases the desktop app (see Releases), and the installed simplkode offers the update. That is how changes reach the user.

### Browser development

`zap up` runs simplkode in a browser: the `server` service (`apps/server/scripts/dev/serveBrowserDev.ts`) and the renderer's Vite server. Open the Zap homepage. Without Electron, the renderer uses a stand-in bridge (`apps/renderer/src/browserDev/`) that connects to that server and signs in with `VITE_SIMPLKODE_DEV_AUTH_TOKEN`, a random local secret in the ignored `.env` (`zap task dev-token` creates it; `setup` and `worktree-setup` run it). The token stops other web pages from driving the local server, which runs agents. Chats live in `~/Documents/simplkode dev` (`simplkode dev (<instance>)` for other Zap instances). Renderer changes hot-reload; server changes need `zap restart server`. Neither touches the installed app.

The Electron dev build still exists (`zap --profile desktop up`, sharing that data folder), but don't start it unless the user asks, and never alongside `server`: both would lock the same data.

### Test against your own server

For automated checks, start a throwaway server with `apps/server/scripts/dev/startDevServer.ts` (a temporary home and its own port), as the end-to-end checks do: `pnpm --filter @mp-lb/simplkode-server e2e`, narrowed with `E2E_SCENARIOS`.

### Other agents share this checkout

Several agents may work in this checkout at once. Commit only your own files (`git commit -- <paths>`), leave others' uncommitted work alone, and `git pull --rebase --autostash` before pushing.
