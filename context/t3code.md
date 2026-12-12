## Based on T3 Code

simplkode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it.

Think of simplkode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**Port the engine, seal it behind the sessions interface.** T3 Code's engine (contracts, orchestration, provider adapters, persistence) is copied rather than rewritten, and lives only inside the server. Everything users and clients see is simplkode's own and goes through the sessions interface (`packages/sessions`, see [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md)). No T3 type or concept may cross it: `apps/server/src/sessions` is the one place that translates.

**Three layers.** Think of the app as:

- **App container** (simplkode's own): sessions as a collection, organising, tags, snoozing, archiving, settings.
- **Session client** (the feed, ported from T3 Code): renders one session's transcript, live: messages, tool work, the working timer, lifecycle rows such as "Connecting to Claude". It stays as close to T3's client as it can, so a feed problem can usually be solved by looking at how T3 does it. It lives in `apps/renderer/src/sessions/feed/t3like` (ported files keep T3's paths below it), and is the only feed. The session header's overflow menu also offers two debug views in its place: Raw (the feed data `watchFeed` sends) and Processed (T3's timeline rows and the run state behind them, built from that data). T3's own row components render the T3-like feed, as a plain list in the session view's scroll container. The message composer is not part of it.
- **Session server** (adapted from T3 Code): the engine behind the sessions interface. It's an adaptation rather than the original code, but close enough that T3 is still the first place to look.

The feed is the one exception to keeping T3 client code and types out. It's ported with the tool like the engine, and it reads the same data T3's client does: the sessions interface's `watchFeed` streams the parts of the engine's thread T3 builds its timeline from (the thread, turn items, runs, attempts, nodes, plans, provider sessions, threads and turns, and checkpoints), in the engine's own types. That stream is the only place engine types reach a client; everything else goes through simplkode's own transcript.

**A session is an agent, not a project.** Sessions have no project, repository or branch, only optional working folders (any number, none primary), and the orchestrator doesn't do git, worktrees or diffs: agents do that themselves when told. Undo comes from the harness (Claude's file checkpoints), never from git or simplkode's own snapshots. Prefer leaning on what a harness does natively over building a feature for every provider; fewer features on some providers is an accepted trade-off. Don't build project-scoped settings, navigation or UI. The decisions behind this are in [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md#decisions).

Port with `zap t t3port -- <command>` and follow [docs/internals/t3-port.md](docs/internals/t3-port.md): copy files with the tool (never by hand), don't restyle ported files, mark changed files `modified`, and cut unwanted features together with their call sites rather than stubbing them.
