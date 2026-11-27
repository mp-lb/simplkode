## Based on T3 Code

Simplcode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it.

Think of Simplcode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**Port the engine, seal it behind the sessions interface.** T3 Code's engine (contracts, orchestration, provider adapters, persistence) is copied rather than rewritten, and lives only inside the server. Everything users and clients see is Simplcode's own and goes through the sessions interface (`packages/sessions`, see [docs/internals/sessions-interface.md](docs/internals/sessions-interface.md)). No T3 type or concept may cross it: `apps/server/src/sessions` is the one place that translates.

**There are no projects or folders.** Users never pick a project or folder. T3 Code's engine needs a project per thread, so every session belongs to its hidden scratch project and runs in its own hidden folder; users mention projects in the prompt. Don't build project-scoped settings, navigation or UI.

Port with `zap t t3port -- <command>` and follow [docs/internals/t3-port.md](docs/internals/t3-port.md): copy files with the tool (never by hand), don't restyle ported files, mark changed files `modified`, and cut unwanted dependencies with stubs at service boundaries.
