# OpenCode

OpenCode, the open-source agent CLI, used here for models such as GLM and Kimi. Facts here are as of 2026-11-28, from the ported adapter; Simplcode hasn't yet run a real OpenCode session.

Main code: `packages/provider-opencode/src/server/` (`driver.ts`, `status.ts`, `OpenCodeRuntime.ts`, `adapter.ts` for OpenCode 1.x, `v2/adapter.ts` for 2.x), and its wiring in `apps/server/src/server.ts`.

## At a glance

|               |                                                                                                            |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| Runs as       | An `opencode serve` HTTP server, spawned by Simplcode or an existing one, driven through OpenCode's SDK    |
| Versions      | 1.x and 2.x, each with its own adapter                                                                     |
| Sign-in       | Model keys are configured in OpenCode itself; Simplcode lists only providers OpenCode reports as connected |
| Access levels | ask, edits and full; auto behaves like ask                                                                 |
| Scope         | Edits are controlled by permission rules; there's no OS sandbox                                            |
| Attachments   | 1.x: images, text and PDF up to 20 MB; 2.x: images only; both also pass paths                              |
| Subagents     | Native child sessions, including background ones                                                           |
| Plan mode     | Off: sessions always use the `build` agent                                                                 |
| Usage limits  | Token counts per step; limits from the server or OpenCode Go                                               |
| Tests         | Unit tests for helpers; the replay fixtures exist but never run                                            |

## How it runs

With the `serverUrl` setting blank (the default), Simplcode spawns `opencode serve` on a free local port and treats it as ready when it prints "server listening on". With `serverUrl` set, it connects to that server, using the `serverPassword` setting for basic auth. The binary comes from the `binaryPath` setting (default `opencode`).

The major version picks the adapter:

- **1.x** (`adapter.ts`): one server per session, started in the session's folder, because a server is bound to its directory.
- **2.x** (`v2/adapter.ts`): one shared server for all threads, protected by a generated password, stopping after 30 seconds idle.

`OpenCodeServerLedger` records each spawned server under `<stateDir>/opencode-servers/<pid>.json`, and at start-up stops servers whose owning app died, checking identity so a reused pid is never killed (Linux and macOS only).

## Data and resume

OpenCode keeps its data in its own SQLite databases under `$OPENCODE_DATA_DIR` or `~/.local/share/opencode`, including its `auth.json`. The engine stores OpenCode's session id. On resume, 2.x fetches the session, rewrites its permission rules, recovers shells and moves the session if the folder changed. Pending approvals don't survive a restart.

## Sign-in

Simplcode configures no model credentials. Users set up their GLM, Kimi or other keys in OpenCode, and Simplcode lists only the providers OpenCode reports as connected ("N upstream providers connected"). For 2.x, being able to read the model catalog counts as signed in.

## Models

Models come from OpenCode's catalog (connected providers only), named `provider/model`. Reasoning variants appear as an option, and 1.x also offers OpenCode's primary agents (default `build`). Simplcode currently sends only the model, so OpenCode uses its default variant.

## Access

| Simplcode | OpenCode 2.x rules                         |
| --------- | ------------------------------------------ |
| ask       | Shell, edits and other folders ask         |
| edits     | Edits allowed; shell and other folders ask |
| auto      | Same as ask: OpenCode has no reviewer      |
| full      | Everything allowed                         |

1.x starts from deny-all, then allows reads, search, todos, subagents, skills and questions; reading `.env` files asks. 2.x can change mode mid-session; 1.x can't.

## Approvals and questions

Permission requests become approvals. 2.x offers cancel, decline, "allow for this session" (only when OpenCode offers to save the rule) and approve. Session grants are kept by Simplcode as its own rules, sending OpenCode only "once" or "reject". A decline first steers the model not to retry, then rejects. Questions arrive as forms; forms with links, hidden or conditional fields are cancelled and fail the turn.

## Folders

The working folder is the session's scratch folder. Extra folders get rules allowing access to them, skipping paths with glob characters. Writes are controlled only by the edit rule.

## Attachments

- 1.x: png, jpeg, gif, webp, plain text and PDF files up to 20 MB, sent as file parts.
- 2.x: images only.
- Both also put attachment paths in the message text. A server you connect to (rather than one Simplcode spawned) gets no file parts.

## Subagents and background work

Native. 2.x tracks OpenCode's subagent tool, including background subagents whose reports wake the parent turn. 1.x tracks task children and copies permission rules down to them. Subagents can't be closed individually; Stop ends background children.

## Plan mode

Off. OpenCode has a native `plan` agent, but the engine has no plan mode, so 2.x sessions always use `build` and 1.x uses `build` unless a model option names another agent (Simplcode sends none). Unclear whether the model can pick `plan` for a subagent call.

## Steering and interruption

1.x queues a message behind the running loop; Stop calls `session.abort`. 2.x delivers a mid-turn message as a steer; Stop calls `session.interrupt`, and if OpenCode doesn't confirm, the user can force stop.

## Usage limits

Tokens are counted from each step. For limits, 2.x asks the server first, then falls back to the OpenCode Go key and opencode.ai.

## Instructions

Simplcode's runtime note is sent as the system prompt on every message (1.x), or stored once as a session instruction entry that's rewritten only when it changes (2.x).

## Quirks

1. Before 2.2.6, MCP tools load 100 ms after connecting, so the adapter waits 250 ms.
2. Native goals need 2.2.5 or later.
3. 2.2.5 lists models only after its scan finishes; a cold server returns 503 for about a minute.
4. 2.x converts the shared database in place, so downgrading isn't supported, and updates stay within a major version.
5. Start-up retries when SQLite is busy.
6. Free-tier models return 403 on title generation and refuse denied reads or shell permissions.
7. Rejecting a request without a message cancels the whole run.
8. Child sessions copy only some permission rules when created, so the adapter rewrites them.
9. OpenCode waits forever for an unanswered request.
10. Silence beyond the 10–15 second heartbeat means the stream is stuck.
11. The shell tool reports success even when the command fails.
12. A server you connect to gets no attachments, no MCP tools, and uses its own working folder.

## T3 leftovers to remove

- The code for T3's per-thread tool server (`t3-code`), its permission rules, the orchestration prompt and the `t3_background_wait` instruction. Sessions no longer attach the server (`configureMcp: false` in `runtimeLayer.ts`).
- The session instruction entry's key, `t3-code`.
- Handling for T3's `html_render` and `send_to_user` tools.

## Tests

- Unit tests cover the server owner and ledger, tool items, the 2.x catalog, server and service. The adapters, driver and status have no unit tests.
- 19 replay fixtures exist (`opencode_*` for 1.x, `opencode2_*` for 2.x), but nothing runs them: there's no `OpenCodeReplayFixtures.integration.test.ts`. Porting it is the cheapest way to cover OpenCode before relying on it.
