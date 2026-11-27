# Sessions interface

`packages/sessions` (`@mp-lb/simplcode-sessions`) is the one way clients start, drive and watch agent chat sessions. The desktop UI will move onto it; a CLI or an orchestrator that spins off sessions would use the same calls.

Think of a session like `docker run`: you give it a prompt, a model and optionally an access level, and it runs in its own contained environment. Clients never see how the server runs it.

## The calls

| Call                     | What it does                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------- |
| `sessions.start`         | Starts a session from `{ prompt, model, access? }` and returns its id.              |
| `sessions.send`          | Sends a follow-up prompt; while the agent works, it steers it.                      |
| `sessions.stop`          | Stops the agent's current work. The session stays open.                             |
| `sessions.respond`       | Answers an approval or the agent's questions.                                       |
| `sessions.update`        | Changes the model or access level from the next turn.                               |
| `sessions.list`          | A live list of every session.                                                       |
| `sessions.watch`         | A live transcript: a snapshot, then each change. `applyTranscriptEvent` folds them. |
| `sessions.providers`     | A live list of the providers on this machine and their models.                      |
| `sessions.prepareUpload` | Prepares an attachment; the client then POSTs its bytes to the returned URL.        |

The protocol is an Effect RPC group, `SessionsRpcs`, so the server and every client share one typed definition.

## The words

- **Prompt:** text plus uploaded attachment ids.
- **Model:** `{ provider, model }`, such as `{ provider: "claude", model: "claude-opus-5-5" }`.
- **Access:** `ask`, `edits`, `auto` or `full`.
- **Transcript:** the session summary, its entries (`user`, `assistant`, `thinking`, `tool`, `notice`) and the requests the agent is waiting on (`approval` or `questions`).

## No folders

The interface takes no directory. Every agent CLI needs a working folder, so the server gives each session its own hidden scratch folder. Users mention projects in the prompt and the agent finds them.

## What sits behind it

The server implements the interface over the chat engine ported from T3 Code (see [t3-port.md](t3-port.md)). One module translates between the two, and nothing from the engine (projects, threads, runs, environments, provider instances, runtime modes) crosses the interface. The engine's concepts stay inside the server, where it can be shrunk or replaced without touching clients.

Providers plug in beneath the engine through its driver system.
