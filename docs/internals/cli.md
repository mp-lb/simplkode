# The `simplkode` CLI

`apps/cli` (the `simplkode` npm package) is simplkode's command line, installed as both `simplkode` and `sk`. It runs a computer headless (`simplkode up`, for the [fleet](fleet.md)), signs a computer in and out and shows where it stands, and exports and imports the repo list, so it can be backed up, compared and restored on another machine (the `simplkode-data-sync` skill in Forum's `mp-lb/skills` store uses it to keep a copy in Forum).

```sh
simplkode up                                         # run this computer headless, until Ctrl+C
simplkode status                                     # the account, this computer and the fleet
simplkode login                                      # sign in to MAP Lab, which joins the fleet
simplkode logout                                     # sign out, which leaves it
simplkode repos export [--output <file>]             # JSON to stdout by default
simplkode repos import <file> [--dry-run] [--prune]  # "-" reads stdin
simplkode --version
```

All take `--dev` (the dev build's home, simplkode dev) and `--home <dir>` (a server with that home, such as a throwaway one from `startDevServer.ts`).

## Running a computer headless

`simplkode up` runs the server the desktop app runs, with no Electron, so a machine (a server, a spare laptop) can take agents driven from the window on another computer or a phone. It's the same computer as the desktop app would be on that machine:

- **The server is bundled beside the CLI** (`dist/server.mjs` and the `process-launcher.mjs` helper, built as the desktop app builds them) and started the way the desktop starts it (`startServer.ts`: a bootstrap on file descriptor 3, `--mode desktop`). Its output goes to its logs, in `<home>/userdata/logs`.
- **The same home and data folder as the desktop app** (`~/.config/simplkode/server` and `~/Documents/simplkode` on Linux), so its chats, settings and fleet identity are the machine's, and the server's ownership lock stops the two running at once (it says so). With `--home`, the data folder is `data` inside that home.
- **Signing in:** when the server isn't signed in and there's someone at the terminal, `up` signs in first (`signInFleet.ts`), as `simplkode login` does on a running one. The server makes the sign-in page (`signInFlow` in `apps/server/src/fleet`) and the CLI prints it. When the browser can open on this machine, its page comes back to a loopback port on the server; over SSH or without a display, the page it lands on won't load, and you paste its address back into the terminal, which the server finishes with (`finishSignIn`). Without a terminal, `up` runs signed out until `simplkode login`.
- **Stopping:** Ctrl+C (or SIGTERM) stops the server and waits for it.

## Install

```sh
npm install -g simplkode    # or run once with npx simplkode up
```

The package is the bundled CLI and server and nothing else (`files: dist`); the workspace packages it builds from are dev dependencies, so installing it pulls in nothing. Its README is what npm shows. ArcNet's "Release npm packages" workflow (`.github/workflows/release-packages.yaml`) publishes it on every push to `main` that changes what it packs, with the next patch version; don't bump `version` by hand.

From the repo, `zap task cli-link` bundles it with tsup into `apps/cli/dist` (the CLI in `simplkode.mjs`, the server beside it; no workspace sources or `node_modules` needed at run time) and `npm link`s it, so `simplkode` and `sk` run this checkout's build in place of the published package (a computer set up with computer-setup has that installed, and leaves a linked one alone). The link follows the folder, so after a change `pnpm build` (here or at the root) is enough.

## It talks to the running app

Apart from `up`, which starts it, the CLI talks to a running server. For repos it calls the app's own `exportRepos` and `importRepos` (see [Export and import](app.md#export-and-import)), the same calls the repos dialog uses, rather than opening `state.sqlite` itself:

- the app is usually running when it's used (agents run inside it), and its server keeps the repo list in memory, so a write straight to the database would go unseen until a restart and could be overwritten by the next edit in the app;
- the server's ownership lock means nothing else should own that database while it runs;
- one code path does the merging, checking and saving for the UI and the CLI, and the repos dialog updates live.

So the app must be running. When it isn't, the CLI says so and exits non-zero. An import's file is checked before the CLI looks for the app, so a bad file is reported either way.

### Finding and signing in to the server

The desktop app starts its server on a random port, with a home of `server` in Electron's `userData` folder (`~/.config/simplkode/server` on Linux, `~/Library/Application Support/simplkode/server` on macOS, `%APPDATA%\simplkode\server` on Windows). The CLI reads from its `userdata` folder (`serverStateDir.ts`, `findServer.ts`):

- `server-runtime.json`, which the server writes on start, for its address and process id; a missing file or a process that's gone means the app isn't running;
- `secrets/cli-token.bin`, 32 random bytes the server makes on first start and keeps (`CLI_TOKEN_SECRET_NAME` in `apps/server/src/auth/EnvironmentAuth.ts`).

It trades the token, hex-encoded, for a bearer session at `/oauth/token` exactly as the desktop app trades its bootstrap token (subject `cli`), then opens `/app` with a WebSocket ticket. The secrets folder is readable only by the user and already holds the key that signs every session, so the token gives nothing that reading that folder didn't. An app from before this token existed has no `cli-token.bin`; the CLI then asks for an update.

## Code

- `src/main.ts`: arguments and dispatch; errors print as `simplkode: <message>`. `src/version.ts`: the version, from `package.json`.
- `src/commands/`: one file per command.
- `src/callApp.ts`, `src/signIn.ts`: sign in and make one call through `makeAppClient`, giving up after 20 seconds (or a day, for calls that wait on the person).
- `src/startServer.ts`: starting the bundled server, for `up`. `src/signInFleet.ts`, `src/askLine.ts`, `src/canOpenBrowser.ts`: signing in to MAP Lab from the terminal. `src/formatFleet.ts`: `status`'s text.
- `src/readDataExport.ts`, `src/formatImportPlan.ts`: checking an export file and printing an import's changes.

A new command is a file in `src/commands/` and a line in `main.ts` and `usage.ts`, built on an app call so the UI can share it.
