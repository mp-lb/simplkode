# Sessions interface

`packages/sessions` (`@mp-lb/simplcode-sessions`) is the one way clients start, drive and watch agent chat sessions. The desktop UI uses only it; a CLI or an orchestrator that spins off sessions would use the same calls.

Think of a session like `docker run`: you give it a prompt, a model and optionally an access level, and it runs in its own contained environment. Clients never see how the server runs it.

## The calls

| Call             | What it does                                                                        |
| ---------------- | ----------------------------------------------------------------------------------- |
| `sessions.start` | Starts a session from `{ prompt, model, access? }` and returns its id.              |
| `send`           | Sends a follow-up prompt; while the agent works, it steers it.                      |
| `stop`           | Stops the agent's current work. The session stays open.                             |
| `respond`        | Answers an approval or the agent's questions.                                       |
| `update`         | Changes the model or access level from the next turn.                               |
| `list`           | A live list of every session.                                                       |
| `watch`          | A live transcript: a snapshot, then each change. `applyTranscriptEvent` folds them. |
| `providers`      | A live list of the providers on this machine and their models.                      |
| `prepareUpload`  | Prepares an attachment; the client then POSTs its bytes to the returned URL.        |

The protocol is an Effect RPC group, `SessionsRpcs`, so the server and every client share one typed definition. `makeSessionsClient(sessionsSocketUrl({ httpBaseUrl, bearerToken }))` gives a typed client (`client.start(...)`, `client.watch(...)`) that reconnects on its own.

## The words

- **Prompt:** text plus uploaded attachment ids.
- **Model:** `{ provider, model }`, such as `{ provider: "claude", model: "claude-opus-5-5" }`.
- **Access:** `ask`, `edits`, `auto` or `full`.
- **Transcript:** the session summary, its entries (`user`, `assistant`, `thinking`, `tool`, `notice`) and the requests the agent is waiting on (`approval` or `questions`).

## No folders

The interface takes no directory. Every agent CLI needs a working folder, so the server gives each session its own hidden scratch folder. Users mention projects in the prompt and the agent finds them.

## What sits behind it

The server implements the interface over the chat engine ported from T3 Code (see [t3-port.md](t3-port.md)). `apps/server/src/sessions` is the only code that touches both:

- `sessionsRoute.ts` serves `GET /sessions`. Each connection signs in with a WebSocket ticket from T3's auth routes.
- `engine/` is the engine as sessions see it: a handful of operations (launch a thread, dispatch a command, read a thread, follow its changes, list threads, providers, attachment URLs), each a few lines over the engine's own services. `makeEngine` captures those services once at startup.
- `calls/` holds one file per call. They send the engine's commands (launch, dispatch, stop, respond, set model, set runtime mode).
- `translate/` turns the engine's threads, projections and provider instances into sessions, transcripts and providers, and back. It's pure, and tested.
- `watch` re-reads the thread whenever its stored events move on (at most every 50 ms) and sends only the entries that changed, so a transcript is always exactly the translation of the engine's current state.

Nothing from the engine (projects, threads, runs, environments, provider instances, runtime modes) crosses the interface. The engine's concepts stay inside the server, where it can be shrunk or replaced without touching clients.

Providers plug in beneath the engine through its driver system. A provider's id is its driver's (`claude`, `codex`, `opencode`, …); only each driver's default instance is offered.

## Known limits

- A transcript shows a thread's most recent history window, as T3's own snapshots do.
- Uploads not sent within the server's lifetime are forgotten.
