## Based on T3 Code

Simplcode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it.

Think of Simplcode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**Port the engine, seal it behind the sessions interface.** T3 Code's engine (contracts, orchestration, provider adapters, persistence) is copied rather than rewritten, and lives only inside the server. Everything users and clients see is Simplcode's own and goes through the sessions interface (`packages/sessions`, see [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md)). No T3 type or concept may cross it: `apps/server/src/sessions` is the one place that translates.

**A session is an agent, not a project.** Sessions have no project, repository or branch, only optional working folders (any number, none primary), and the orchestrator doesn't do git, worktrees or diffs: agents do that themselves when told. Undo comes from the harness (Claude's file checkpoints), never from git or Simplcode's own snapshots. Prefer leaning on what a harness does natively over building a feature for every provider; fewer features on some providers is an accepted trade-off. Don't build project-scoped settings, navigation or UI. The decisions behind this are in [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md#decisions).

Port with `zap t t3port -- <command>` and follow [docs/internals/t3-port.md](docs/internals/t3-port.md): copy files with the tool (never by hand), don't restyle ported files, mark changed files `modified`, and cut unwanted features together with their call sites rather than stubbing them.
