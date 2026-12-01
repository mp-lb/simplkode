## Local development

Assume the installed (production) Simplcode is running separately, and that the user, and often you, work inside an app: the installed one, or the dev build. The dev build is the default Zap profile (`renderer` and `desktop` services). It runs beside the installed app with its own data: chats in `~/Documents/Simplcode Dev`, logs and settings in `~/.config/Simplcode Dev`. Dev changes never reach the installed app until a desktop release (see Delivery).

### You may be running inside the dev app

If your chat lives in the dev app, its server runs you. Restarting the `desktop` service restarts that server and your own process, and the chats of any other agents in it. A chat cut off by a restart carries on when the user sends another message, so a restart is acceptable, but keep them rare and deliberate.

- **Renderer (UI) changes hot-reload.** They need no restart. If the window looks stale after new files appear, Vite served a stale module: `zap restart renderer`. If the window is still stuck, it needs a `desktop` restart.
- **Server, main-process, preload and migration changes need `zap restart desktop`.** Do it as the last step of your turn, delayed so your reply finishes first, and tell the user:
  `setsid nohup sh -c 'sleep 45; cd <repo> && zap restart desktop' >/dev/null 2>&1 </dev/null &`
- **Never wipe the dev data** (`~/Documents/Simplcode Dev`) without asking: chats live there, possibly the one you're in.

### Test against your own server

Don't test against the dev app. Start your own server with `apps/server/scripts/dev/startDevServer.ts` (a temporary home and its own port), and point a browser (`agent-browser start`) at the renderer's dev server with a stand-in `window.simplcode` bridge (`build`, `server`, `updater` and `titleBar`). The end-to-end checks do the same: `pnpm --filter @mp-lb/simplcode-server e2e`, narrowed with `E2E_SCENARIOS`.

### Other agents share this checkout

Several agents may work in this checkout at once. Commit only your own files (`git commit -- <paths>`), leave others' uncommitted work alone, and `git pull --rebase --autostash` before pushing.
