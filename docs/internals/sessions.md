# Sessions

> **Interim.** This describes the first, hand-built version. It's being replaced by code ported from T3 Code; see [t3-port.md](t3-port.md).

A session is one conversation with an agent, running in a folder. (Earlier notes may call these chats.)

## Packages

```
provider-core      contract: AgentProvider, AgentSession, AgentEvent
   ▲        ▲
provider-claude   session            ← SessionManager, schemas, reducer
   ▲                ▲
   └── apps/desktop ┘                ← wires providers + file store, serves IPC
                    ▲
              apps/renderer           ← sidebar, draft view, session view
```

- **`provider-core`** defines what a provider does: `startSession({ cwd, resume, onEvent })` returns an `AgentSession` with `send`, `interrupt` and `close`. Providers report normalized `AgentEvent`s (`text_delta`, `message_completed`, `tool_started`, `tool_completed`, `turn_completed`, `turn_failed`, `session_started`, `session_ended`).
- **`provider-claude`** runs one long-lived Claude Code process per live session through the Claude Agent SDK's streaming input, so follow-ups reach the same process. `mapClaudeMessage` translates SDK messages into agent events. Subagent traffic is left out for now.
- **`session`** doesn't depend on any provider. `SessionManager` creates sessions, starts provider sessions lazily, folds events into session state with the pure `applyAgentEvent` reducer, persists through an injected `SessionStore`, and reports `SessionChange`s (a summary or a single timeline item, so streaming doesn't resend the whole timeline). It is platform-neutral, so the renderer imports its schemas and types directly.

Adding a provider means a new `packages/provider-<name>` that implements `AgentProvider`, registered in `apps/desktop/src/sessions/registerSessions.ts`.

## Lifecycle

1. **Draft.** "New session" shows a composer. Nothing exists yet.
2. **Create.** Sending the first message calls `sessions.create({ providerId, cwd, text })`. The manager creates the session (titled from the first line), starts the provider session and sends the message.
3. **Turns.** Each message adds a `user_message` item and sets the status to `running`. Provider events stream in as items. The turn ends `idle` or `error`.
4. **Restart.** Sessions are saved as JSON in `<userData>/sessions/`. On launch, turns cut off by the exit are marked `idle`. The next message starts a new provider session that resumes the provider's conversation (`providerSessionId`).

Saving skips `text_delta` events; the completed message is saved instead.

## Claude Code specifics

- Simplcode uses the person's installed `claude` (found on PATH or in common install folders), not the SDK's bundled binary, which keeps the Electron app small.
- Sessions run with **full access** (`bypassPermissions`), matching T3 Code's default. There is no approval UI yet, so `permissionPrompts: "none"` denies anything that would wait on a person.
- Claude Code loads user, project and local settings, so CLAUDE.md files, skills and MCP servers apply as they do in the CLI.

## Not built yet

- Tool approvals and a per-session access level.
- Choosing a model or provider in the draft view (only Claude exists).
- Renaming, archiving or deleting sessions.
- Showing subagent activity, thinking, or token usage.
