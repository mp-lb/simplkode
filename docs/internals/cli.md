# The `simplkode` CLI

`apps/cli` (`@mp-lb/simplkode-cli`) is a small command line for the running app. For now it exports and imports the repo list, so it can be backed up, compared and restored on another machine (the `simplcode-data-sync` skill in Forum's `mp-lb/skills` store uses it to keep a copy in Forum).

```sh
simplkode repos export [--output <file>]             # JSON to stdout by default
simplkode repos import <file> [--dry-run] [--prune]  # "-" reads stdin
```

Both take `--dev` (the dev build's app, simplkode dev) and `--home <dir>` (a server started with that home, such as a throwaway one from `startDevServer.ts`).

## Install

`zap task cli-link` bundles it into one file with tsup (`apps/cli/dist/simplkode.mjs`, no workspace sources or `node_modules` needed at run time) and symlinks it as `~/.local/bin/simplkode`, and as `~/.local/bin/simplcode`, the deprecated name from before the rename (it warns when run under that name). Run it again after changing the CLI. `pnpm build` rebuilds it with everything else.

## It talks to the running app

The CLI calls the app's own `exportRepos` and `importRepos` (see [Export and import](app.md#export-and-import)), the same calls the repos dialog uses, rather than opening `state.sqlite` itself:

- the app is usually running when it's used (agents run inside it), and its server keeps the repo list in memory, so a write straight to the database would go unseen until a restart and could be overwritten by the next edit in the app;
- the server's ownership lock means nothing else should own that database while it runs;
- one code path does the merging, checking and saving for the UI and the CLI, and the repos dialog updates live.

So the app must be running. When it isn't, the CLI says so and exits non-zero. An import's file is checked before the CLI looks for the app, so a bad file is reported either way.

### Finding and signing in to the server

The desktop app starts its server on a random port, with a home of `server` in Electron's `userData` folder (`~/.config/simplkode/server` on Linux, `~/Library/Application Support/simplkode/server` on macOS, `%APPDATA%\simplkode\server` on Windows). The CLI reads from its `userdata` folder (`serverStateDir.ts`, `findServer.ts`), or from the folder's old name (`Simplcode`) while only that exists:

- `server-runtime.json`, which the server writes on start, for its address and process id; a missing file or a process that's gone means the app isn't running;
- `secrets/cli-token.bin`, 32 random bytes the server makes on first start and keeps (`CLI_TOKEN_SECRET_NAME` in `apps/server/src/auth/EnvironmentAuth.ts`).

It trades the token, hex-encoded, for a bearer session at `/oauth/token` exactly as the desktop app trades its bootstrap token (subject `cli`), then opens `/app` with a WebSocket ticket. The secrets folder is readable only by the user and already holds the key that signs every session, so the token gives nothing that reading that folder didn't. An app from before this token existed has no `cli-token.bin`; the CLI then asks for an update.

## Code

- `src/main.ts`: arguments and dispatch; errors print as `simplkode: <message>`.
- `src/commands/`: one file per command.
- `src/callApp.ts`, `src/signIn.ts`: sign in and make one call through `makeAppClient`, giving up after 20 seconds.
- `src/readDataExport.ts`, `src/formatImportPlan.ts`: checking an export file and printing an import's changes.

A new command is a file in `src/commands/` and a line in `main.ts` and `usage.ts`, built on an app call so the UI can share it.
