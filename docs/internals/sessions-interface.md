# Sessions interface: the agent abstraction

`packages/sessions` (`@mp-lb/simplkode-sessions`) is simplkode's agent abstraction: the one way clients start, drive and watch agents. The desktop UI uses only it. A CLI, or an orchestrator that runs a pool of agents, would use the same calls.

Think of a session like `docker run`: you give it a prompt, a model and optionally an access level, and an agent starts working. Clients never see how the server runs it.

## Decisions

These shape everything below. Revisit them deliberately, not by drift.

### It's a library

The agent abstraction is structured as a library, whether or not it's ever published: the interface package, plus the server that implements it. The desktop app is one client of it, and an orchestrator would be another.

Clients keep their own representation of sessions, and everything that's about managing a collection of sessions lives with them: lists and their ordering, search, pins, tags, unread state, triage. That duplicates a little state, which is worth it for a clean boundary.

The test for where a feature goes: could a client do it correctly using only the public calls? If so, it belongs to the client. If it needs to know what's inside (the provider's own files, the engine's records, running turns), it belongs here.

| Feature                  | Where      | Why                                                                                                                          |
| ------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Snooze, settle, archive  | The client | They're labels. The desktop app keeps them itself (see [app.md](app.md)).                                                    |
| Folders for organising   | The client | Also just a label per session.                                                                                               |
| Delete (planned)         | Here       | Only the server knows everything to remove: running work, child sessions, the engine's records and the provider's own files. |
| Rewind                   | Here       | It needs the provider's checkpoints.                                                                                         |
| Queue management         | Here       | The engine owns the queue.                                                                                                   |
| Provider setup (planned) | Here       | Sign-in, limits and installs are provider details.                                                                           |

The server owns its storage, set once when it starts (its home folder), not per session.

### A session is an agent, not a project

A session has no project, repository or branch. It can optionally list working folders, any number of them, and none is primary.

Why: changes often cut across projects, and a change can belong to two projects equally. Agents also do work that isn't code. A lean session that knows nothing about projects works for all of it, and makes a good building block for orchestration.

### Smart agents, simple orchestrator

The orchestrator stays simple. It doesn't do git, worktrees, branches, pull requests or diffs. Agents do those things themselves when they're told to, through their instructions or the prompt.

Why: agents are capable enough to manage this, and keeping it out of the core keeps the abstraction small and reusable. T3 Code made the opposite choice because it's built around one workflow (thread, branch, pull request). simplkode is built around agents.

### Two kinds of subagent, as T3 Code has

simplkode follows T3 Code here and runs two kinds of subagent side by side:

- **A harness's own subagents**, such as Claude's Agent tool. Claude decides to start them and runs them itself. Each runs in a child session that the parent's transcript links to. Clients can watch it but can't message it: only its provider drives it, so you message the parent instead.
- **Delegated subagents.** simplkode gives agents a tool server with T3's delegation tools (`delegate_task`, `task_status`, `task_cancel`). `delegate_task` starts a full child session that simplkode runs, with its own provider session. It runs in the parent's folder with only the task as its prompt. The parent's transcript links to it, and the user can open it and message it like any session. When it finishes, its result goes back to the parent, which wakes up to read it.

Both kinds stay out of `list`: they belong to their parent. Each child reports its parent's id and whether it takes messages.

Why: the subagent experience is core. T3 Code had already worked out how both kinds behave together (when to wake the parent, how results are delivered, what Stop does to children), so simplkode keeps T3's design and code rather than inventing its own.

Providers that can't serve the tool server just don't get delegation (or secret requests, the server's other tool). Claude and OpenCode get it. Antigravity doesn't yet (see [Known limits](#known-limits)).

### Undo comes from the harness, not from git

Editing an earlier message rewinds the conversation to it, and can optionally put the files back as they were then. simplkode doesn't snapshot files itself, and doesn't use git for this. Restoring files is the harness's job: Claude Code backs up each file before changing it (the SDK's `enableFileCheckpointing` and `rewindFiles`). Providers without such a feature can rewind the conversation but not the files. simplkode shows no diffs. Today every rewind keeps the files (planned: restoring them where the harness can).

Why: T3 Code snapshotted the folder after every turn into hidden git refs, which only works in git repositories and was a lot of machinery. The harness already tracks its own edits, so leaning on it gives undo without the machinery. (The ported engine has no git code; its checkpoint records only mark where a rewind can go. See [t3-port.md](t3-port.md).)

### Permissions follow Claude Code

Claude Code is the reference. Its full-access mode can write anywhere on the machine, and so can simplkode's by default.

A session works in its own folder plus its **folders** (`start`'s `folders`: for the app, the chat's repos). The harness treats them all as its workspace, the way Claude Code treats its working directory and `--add-dir` folders. Picking repos means "work here". There's no separate setting to fence the agent in: the **access** level decides how much it asks, and what it asks about depends on whether a change is inside the workspace:

| Access  | Inside its folder and the chat's repos                         | Elsewhere on the machine                       |
| ------- | -------------------------------------------------------------- | ---------------------------------------------- |
| `ask`   | Asks before edits and commands.                                | Asks before edits and commands.                |
| `edits` | File edits go through; commands ask.                           | File edits ask; commands ask.                  |
| `auto`  | The provider approves routine actions and asks about the rest. | The same; the provider decides what's routine. |
| `full`  | Never asks.                                                    | Never asks.                                    |

Reading is never limited, because agents need to read docs, configs and other projects. A chat with no repos works in its own folder alone, so under `edits` an edit anywhere else asks.

The folders reach providers as the workspace's extra roots (`workspace.extraRoots` in the runtime policy): Claude gets them as additional directories, OpenCode allows them as its own (its `edit` rule still decides whether edits ask) and Antigravity counts changes there as inside the workspace. Under `edits`, Claude's shell commands still ask, but a command that's approved can write anywhere; Claude's sandbox could hold commands to the workspace too (see [Known limits](#known-limits)).

### The repos folder (planned)

Most people keep their projects in one folder. simplkode asks for it once, as a setting for the whole machine, and tells every agent where it is, so you can mention a project by name without giving its path.

Sessions start in their own chat folder rather than the repos folder, so agents don't leave stray files there. A provider that needs folders up front gets the session's chosen folders, or the repos folder when none were chosen.

### Provider setup belongs to the adapters

Signing in to a provider, its usage limits and reset times, and installing or updating its CLI are part of each provider's adapter, alongside how it runs turns. They're critical to using an agent at all, so the interface exposes them per provider (planned), in simplkode's own terms.

### No plan mode

Agents act; they don't propose plans for approval. Claude never gets its plan-mode tools, the engine has no plan mode (its interaction mode has the one value `default`) and no proposed plans. `start` and `send` refuse prompts that start with `/plan`, since some harnesses enter a plan mode from that command. Agents still keep to-do lists to track their own progress.

### Claude comes first

Claude Code is the priority provider. Other providers follow its behaviour where they can, and their limits show up as fewer options rather than as different concepts. The providers are Claude, Codex, OpenCode and Antigravity.

Simplicity wins over parity: simplkode leans on what each harness does natively, and accepts that some providers offer fewer features rather than building a feature itself to cover the gap. Undo is an example: Claude can restore files, and a provider without file checkpoints simply can't.

## The calls

| Call            | What it does                                                                                                                                                                                                                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`         | Starts a session from `{ prompt, model, access?, instructions?, folders?, title? }` and returns its id. Instructions go to its working folder; `folders` (absolute paths) join its workspace, see [Permissions](#permissions-follow-claude-code). Its title is `title`, or else the prompt's first line. |
| `import`        | Starts a session from an existing Claude conversation; see [Importing](#importing).                                                                                                                                                                                                                      |
| `send`          | Sends a follow-up prompt; while the agent works, it steers it, or queues it with `delivery: "queue"`.                                                                                                                                                                                                    |
| `unqueue`       | Removes a queued prompt without sending it.                                                                                                                                                                                                                                                              |
| `sendNow`       | Sends a queued prompt now: into the current turn, or as a new turn when there's none.                                                                                                                                                                                                                    |
| `rewind`        | Rewinds the conversation to a checkpoint from the feed (`checkpointId`, `scopeId`), as T3 Code's "Edit from here" does: the turns after it are discarded, in the transcript and the provider's own conversation. Files stay as they are. Answers once the agent has rewound.                           |
| `stop`          | Stops the agent's current work. The session stays open.                                                                                                                                                                                                                                                  |
| `delete`        | Deletes a session for good: stops it and removes it with its subagents, the engine's records of them (`thread.delete`, which purges them) and its chat folder. The provider's own transcript, such as Claude's in `~/.claude`, is left. An unknown session is `not_found`.                               |
| `respond`       | Answers an approval or the agent's questions.                                                                                                                                                                                                                                                            |
| `answerSecret`  | Answers or declines a secret the agent asked for in a card; see [Secrets](#secrets).                                                                                                                                                                                                                     |
| `update`        | Changes the model or access level from the next turn, or renames the session (`title`, at most 120 characters).                                                                                                                                                                                          |
| `list`          | A live list of every top-level session. Subagent sessions stay out.                                                                                                                                                                                                                                      |
| `watch`         | A live transcript: a snapshot, then each change. `applyTranscriptEvent` folds them.                                                                                                                                                                                                                      |
| `watchFeed`     | What the T3-like feed is built from, live, in the engine's own types: the most recent history, plus `earlierPages` older pages; see [t3-port.md](t3-port.md).                                                                                                                                            |
| `tokenUsage`    | Tokens agents used today and over the last 7 and 30 days (input and output), re-sent as turns finish; see [Token usage](#token-usage).                                                                                                                                                                   |
| `providers`     | A live list of the providers on this machine, their models, available plan limits, and machine-wide skills and slash commands.                                                                                                                                                                           |
| `commands`      | User-invocable skills and slash commands for one provider, merging machine-wide entries with any discovered inside `folders` (absolute paths or under `~/`).                                                                                                                                             |
| `prepareUpload` | Prepares an attachment; the client then POSTs its bytes to the returned URL. Prepared uploads are kept across restarts until sent.                                                                                                                                                                       |
| `fileUrl`       | A short-lived URL for an image or video on this machine, such as a screenshot an agent mentions by path. Other files are refused.                                                                                                                                                                        |
| `ask`           | Asks a model a one-off question outside any session and returns its JSON answer, held to a JSON Schema where the provider can be.                                                                                                                                                                        |

Planned: `delete` also removes the provider's saved files. Sessions report their folders. Providers also get calls to sign in and out and install or update their CLI. `rewind` can also restore files where the provider can, and providers say whether they can restore files.

The protocol is an Effect RPC group, `SessionsRpcs`, so the server and every client share one typed definition. `makeSessionsClient(sessionsSocketUrl({ httpBaseUrl, bearerToken }))` gives a typed client (`client.start(...)`, `client.watch(...)`) that reconnects on its own.

## Command ids

Every call that changes something can carry an id the client made: `commandId` on `send`, `unqueue`, `sendNow`, `rewind`, `stop`, `delete`, `respond`, `answerSecret` and `update`, and the session `id` on `start` and `import`. The computer carries a command out once and answers a repeat with the first try's outcome, so a client can retry whenever it lost the answer, and never makes a second chat or a doubled message. It's the [fleet's](fleet.md#the-rules) second rule.

- **On the server:** the client's id becomes the engine's command id (`commandIdFor`; a call that becomes several engine commands adds a part, such as `:model`), so the engine's command receipts replay a repeat. Calls that do work before reaching the engine check the receipt first (`alreadyDone`): `send` doesn't take its uploads again. `start` with an id returns the session if it exists, and starts with ids take turns so two tries at once make one chat. A repeated `delete` succeeds though the chat is gone, and a repeated `answerSecret` finds the card answered and succeeds.
- **In the client:** `makeSessionsClient` wraps every such call (`withCommandIds`): it adds a random UUID (`newClientId`, which works on plain-HTTP pages too) unless the caller gave one, and tries again with it while the call is lost on the way (an `RpcClientError`), backing off up to five seconds, for up to two minutes (`retryLostCalls`). The computer's own answers, such as a refusal, aren't retried.
- **The app's calls** (labels, drafts, tags) need no ids: each sets state rather than adding to it, so a repeat changes nothing.

## The words

- **Prompt:** text plus uploaded attachment ids.
- **Provider:** an entry in `providers`. Its `kind` is `"agent"` (a coding agent harness) or `"quick_chat"` (a model answering text with your own API key: no tools, folders or repos, one access level; see [providers/quickchat.md](providers/quickchat.md)).
- **Plan usage:** When available, `providers` includes the account allowances reported by the CLI. The ring beside the session model shows the smallest remaining percentage across applicable, unexpired plan limits. Extra spending caps appear in the details and only drive the ring when there are no plan limits. Clicking shows the individual allowances, local reset times and last update. Missing data leaves the ring hidden.
- **Model:** `{ provider, model }`, such as `{ provider: "claude", model: "claude-opus-5-5" }`.
- **Access:** `ask`, `edits`, `auto` or `full`.
- **Folders:** optional absolute paths the agent works in besides its own folder, such as the chat's repos. Its harness treats them as its workspace.
- **Background work.** A session can include `waitReasons`, the descriptions of pending tasks. A settled session is `background` while it awaits work or `waiting` if only the user can unblock it. Both the list and transcript derive this from the same task records.
- **Transcript:** the session summary, its entries (`user`, `assistant`, `thinking`, `tool`, `notice`), the requests the agent is waiting on (`approval` or `questions`) and its queue (prompts waiting for the current turn to end, next first).
- **Subagent session:** a session another session started. Its `Session` has `parentId` (its parent's id; null for a top-level session) and `takesMessages` (false for a harness's own subagent, true for a delegated one). In the parent's transcript, a subagent is a `tool` entry of kind `agent` whose `childSessionId` names the subagent's session.

## Secrets

An agent that needs a password, token or code only the user has calls the tool server's `request_secret` (T3 Code's, see [t3-port.md](t3-port.md)). The feed shows a card for it (a `secret_request` turn item in `watchFeed`) with one input, or one per field for a multi-value card, a link to where the value comes from, and Save and Decline. The session counts as waiting on the user while the card is open, and the transcript shows the card as a notice ("Asked for GitHub token: saved.").

`answerSecret({ id, requestId, answer })` answers it: `requestId` is the card's turn item id, and `answer` is `{ type: "save", value }` for a card with one input, `{ type: "save", values }` (by field name) for one with fields, or `{ type: "decline" }`. The values go to the server's secret store, never to the engine's records, the transcript, the feed or the logs; the card only learns that it was saved or declined. The agent's waiting call then moves each value to an owner-only file and returns its path, and the agent reads the file inside the command that needs it (`sudo -S -p '' <cmd> < "$file"`). A card that times out (10 minutes by default), whose run ends, or whose call is cut off closes as ended. Answering a card that isn't waiting any more fails as `rejected`, and one that doesn't exist as `not_found`.

The files live in the server's home, beside its secret store (`secrets/files` in its state folder, `<server home>/userdata`; owner-only, with folders only the user can open), and are deleted 24 hours after they were written, by a sweep that runs when the server starts and every hour; a value still waiting in the store after 24 hours is deleted too. A secret the user already pasted in chat can go straight to such a file: the agent passes it as `value` and gets a path back, with no card.

## Subagent sessions

Subagent sessions use the same calls as any session, with these differences:

- `list` leaves them out. Clients find them through the parent's transcript.
- `watch` works on them like any session. A harness's own subagent has no runs of its own, so its status comes from its parent's record of the task: `running` while the task runs, `idle` once it completes, fails or is stopped.
- `send` and `update` work on a delegated subagent. On a harness's own subagent they fail (renaming aside) with a `rejected` `SessionError`, because only its provider drives it.
- `stop` on a delegated subagent stops its session's work, as for any session. On a harness's own subagent it stops that subagent through its parent. Stopping a parent also stops the subagents it delegated.
- `respond` answers requests where they are: a delegated subagent asks in its own session, and a harness's own subagent asks through its parent.
- A follow-up the user sends a finished delegated subagent counts as a new task of the parent's, so its result also goes back to the parent, as in T3 Code.

## Folders

Every agent CLI needs a working folder, so each session gets one inside its chat folder (see [Where state lives](#where-state-lives)). `start` creates the chat folder, then launches the session's thread straight into its `work/` folder: the thread and its first run are created in one engine command, with no preparation step. `start`'s optional `instructions` are written there as `AGENTS.md` and `CLAUDE.md` (`chats/writeInstructions.ts`), the files agent harnesses read standing instructions from, so they reach the agent without being part of the prompt. The app uses them to say which repos a chat works on and where (see [Repos in a new chat](app.md#repos-in-a-new-chat)), and passes the same repos as `folders`. Those are recorded in the chat's `chat.json`; on every turn the engine's runtime policy (`engine/providerSessions/RuntimePolicy.ts`) reads them back (`chats/readChatFolders.ts`) and hands them to the provider, so they apply from the first turn and after restarts and resumes. Delegated subagents run in their parent's folder, so they share its repos. The chat's own folder stays the agent's working directory.

## Where state lives

Everything about chats lives in one data folder: `~/Documents/simplkode` for the desktop app, or `~/Documents/simplkode dev` for a dev build. The server takes it from the desktop's bootstrap (`dataDir`) or `SIMPLKODE_DATA_DIR`, and otherwise uses its state folder (as the dev scripts do).

```
~/Documents/simplkode/
  state.sqlite              the engine's database, for every chat
  uploads/                  attachments uploaded but not yet sent
  chats/
    claude/
      <session id>/
        chat.json           what the chat is: version, id, provider, created time, folders (written once)
        claude.jsonl        a link to Claude's own transcript
        attachments/        what was sent in the chat
        work/               the agent's working folder
```

- One id names everything: the session, the engine's thread, the folder and, for Claude, Claude's own session (the adapter passes the thread's id as Claude's `sessionId`). Find a chat with `chats/*/<id>`.
- The engine's state is one database, not a file per chat: it has one event log, looks across chats (subagents, the list) and is migrated as a whole. Schema changes are T3's migrations (`apps/server/src/persistence/Migrations`).
- Claude writes its transcript in its own config folder (`~/.claude/projects/<working folder>/<id>.jsonl`); moving it would move your login and settings too, so the chat folder links to it. Because Claude files it by the working folder's path, a chat folder must never be renamed or moved.
- A chat's attachments are stored in its folder: a sent attachment's id starts with its session's id, and `attachmentPaths.ts` resolves it there. Sessions without a folder (delegated subagents run in their parent's) keep theirs in `uploads/`. Agents may read the whole `chats` folder for attachments.
- Logs, caches, settings and secrets stay in the server's home in the app's config folder: they're the machine's, not the chats'.
- Don't sync the data folder with a cloud sync tool while the app runs: a live SQLite file can be corrupted that way.

Sessions report `lastReplyAt`: when the agent last finished a turn (its latest run's end), for clients that track what the user has read. They also report `lastMessagedAt`: when the user last sent a message of their own (not a wake, or an agent's message in the user's role), or null if never. The app sorts its sidebar by when the user last interacted with a chat: `lastMessagedAt`, falling back to `createdAt`.

## Token usage

The server keeps a ledger of the tokens agents use (`apps/server/src/sessions/usage`): one row per provider turn in `token_usage_turns`, with its provider (the harness), model, finish time, input, cached input and output tokens. It follows the engine's event log in the background, recording each turn's `turnTokenUsage` as it's reported, and remembers how far it has read (`token_usage_cursor`), so it carries on after a restart and, the first time, counts the turns already in the log. Deleting a chat leaves its rows, so the totals don't shrink.

Input counts everything sent to the model, cache reads included (usually almost all of it); output counts what it generated, reasoning included. Only the main agent's tokens count for now: Claude's figure for native subagents and compaction can't be trusted yet (see the issue `mplb/mplb::projects/simplkode/issues/claude-other-usage.md`).

`tokenUsage` boils the ledger down to today (since local midnight) and the last 7 and 30 days. The toolbar shows today's output, and hovering or clicking it opens the three periods (`apps/renderer/src/usage`). The per-provider and per-model rows are kept for later, not shown.

## Importing

`import` takes `{ transcript, model, title?, access? }`, where `transcript` is the path of a Claude Code transcript (`<session id>.jsonl`), and returns a new, idle session that carries the conversation on. Only Claude for now. It knows nothing about where the transcript came from: the [chat importers](app.md#importing-chats) (T3 Code and Claude Code) are its clients.

- The chat folder is made as for `start`. The transcript is copied to where Claude looks for the new session's own (`~/.claude/projects/<its work folder>/<new id>.jsonl`), with each entry's `sessionId` changed to the new id. The original is only read, so it keeps working wherever it came from, and the two copies drift apart from there.
- The Claude adapter resumes a new thread whose conversation is already on disk (`ensureThread` in `provider-claude`), so the first prompt carries on from the copy.
- The session's history is written straight into the engine as finished, run-less messages (`engine/writeHistory.ts`, after T3's own session importer): a notice, then what was typed and written back. That includes follow-ups sent while Claude worked (Claude records them as queued commands) and messages sent mid-turn through a `send_to_user` tool (T3 Code's). A turn a finished background task started shows as a notice. Tool calls, thinking, subagents and compaction summaries aren't shown, though Claude remembers them. Times are the transcript's; the session itself is created now.

## What sits behind it

The server implements the interface over the chat engine ported from T3 Code (see [t3-port.md](t3-port.md)). `apps/server/src/sessions` is the only code that touches both:

- `sessionsRoute.ts` serves `GET /sessions`. Each connection signs in with a WebSocket ticket from T3's auth routes.
- `engine/` is the engine as sessions see it: a handful of operations (launch a thread, dispatch a command, write imported history, read a thread, follow its changes, list threads, providers, attachment URLs), each a few lines over the engine's own services. `makeEngine` captures those services once at startup.
- `calls/` holds one file per call. They send the engine's commands (launch, dispatch, stop, respond, set model, set runtime mode).
- `translate/` turns the engine's threads, projections and provider instances into sessions, transcripts and providers, and back. It's pure, and tested.
- Subagent sessions are the engine's child threads (`lineage.relationshipToParent === "subagent"`). A harness's own subagents are created by their provider (`creationSource === "provider"`); delegated ones by T3's `delegated_task.request` command, which the tool server (`apps/server/src/mcp`, served at `/mcp`) sends when an agent calls `delegate_task`. The provider session manager gives each thread's provider session a credential for that server, and the Claude and OpenCode adapters register it as the `simplkode` MCP server.
- `watch` re-reads the thread whenever its stored events move on (at most every 50 ms) and sends only the entries that changed, so a transcript is always exactly the translation of the engine's current state. For a harness's own subagent it also re-reads when the parent's `subagent.updated` events for that task move on, since its status lives there.

The engine itself (`apps/server/src/engine`) is grouped by concern: commands and their dispatch, threads, runs and turns, provider sessions, recovery, subagents, runtime requests, checkpoints, storage, effects and read models. [engine.md](engine.md) describes the layout, the life of a command and the life of a turn.

Nothing from the engine (projects, threads, runs, environments, provider instances, runtime modes) crosses the interface, except `watchFeed`: the T3-like feed reads the engine's turn items, runs, attempts, nodes and plans as they are, so T3's feed code ports unchanged. The engine's concepts stay inside the server, where it can be shrunk or replaced without touching clients.

Providers plug in beneath the engine through one contract, defined in `packages/provider-core`: a driver that builds instances, each with a status snapshot, an adapter that runs turns, and optionally sign-in and usage. Each provider is its own package (`packages/provider-claude`, `provider-opencode`, `provider-antigravity`) and never imports the server; the server only registers them and runs the shared plumbing. The contract, the layout and each adapter's behaviour and quirks are documented in [providers/](providers/README.md). A provider's id is its driver's (`claude`, `opencode`, `antigravity`); only each driver's default instance is offered.

## Versions

A phone or another computer may be older or newer than the computer it reaches, unlike the window, which always matches its server. So the interface has a range of versions, `MIN_API_VERSION` to `API_VERSION` (in `src/version`), covering the sessions interface and the app's calls (`@mp-lb/simplkode-app`). A remote client reads the server's `ServerDescriptor` first (its range, its `capabilities` and its simplkode release) and talks when the two ranges overlap; `apiCompatibility` says which side to update otherwise, and `descriptorCheck` is what the fleet uses. It's how T3 Code's mobile app does it (`ORCHESTRATION_PROTOCOL_VERSION`), with ranges added.

Keep changes readable by both sides, and bump `API_VERSION` only when they can't be:

- **No bump:** a new call, or a new optional field. Unknown fields are ignored when decoding, so older clients skip them; clients treat a missing one as the older behaviour.
- **Bump:** removing or renaming a call or field, changing what one means, making an optional field required, or adding a value to a union or literal that older clients decode (they fail on values they don't know). Where you can, keep serving the older shape beside the new one, so `MIN_API_VERSION` stays put and older devices keep working; raise it once they're gone.
- **A capability:** a feature older servers lack, which a client should offer only where it's there. Add its name to `CAPABILITIES`; a client checks the computer's `version.capabilities` before offering it.

## Known limits

- Antigravity doesn't get the tool server yet, so its agents can't delegate or ask for secrets. T3 attached it through the Agent Client Protocol's MCP support, which simplkode's ACP adapter no longer has.

- A transcript shows a thread's most recent history window, as T3's own snapshots do.
- Under `full` access an agent can write anywhere your user account can.
- Under `edits`, Claude asks before shell commands, but an approved command (`echo > file`) can write outside the workspace. Claude's sandbox would hold commands to the workspace; it isn't on yet.
- A session's folders are set when it starts; `update` can't change them yet.
