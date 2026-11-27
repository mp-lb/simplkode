## Based on T3 Code

Simplcode is heavily based on [T3 Code](https://github.com/pingdotgg/t3code). Keep a clone at `~/Work/_scratch/t3code` and use it as the reference implementation. If it's missing, clone it there; pull before relying on it.

Think of Simplcode as T3 Code stripped down to its bare essentials. The essentials are:

- creating agents;
- the core chat session experience with an agent;
- a simple way to manage agents.

Everything else is out, such as the built-in browser and terminals. When in doubt, leave it out.

**Port the chat session, reinvent its container.** Everything inside a chat session (contracts, the orchestration engine, provider adapters, the server connection, client thread state, chat UI) is copied from T3 Code rather than rewritten. What Simplcode reinvents is the container around a session: how sessions are created, listed and opened.

**There are no projects.** Users never see a project. T3 Code's engine needs one per thread, so a hidden project stands in for each folder; don't build project-scoped settings, navigation or UI.

Port with `zap t t3port -- <command>` and follow [docs/internals/t3-port.md](docs/internals/t3-port.md): copy files with the tool (never by hand), don't restyle ported files, mark changed files `modified`, and cut unwanted dependencies with stubs at service boundaries.
