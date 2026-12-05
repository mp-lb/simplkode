# Antigravity

Google's Antigravity CLI (`agy`), for Gemini models, spoken to over ACP (the Agent Client Protocol). Facts here are as of 2026-11-28, from the ported adapter; Simplcode hasn't yet run a real Antigravity session.

Main code: `packages/provider-antigravity/src/server/`: `adapter.ts`, `driver.ts`, `status.ts`, `acp/` (`AntigravityAcpSupport.ts`, `AntigravityProtocol.ts`), `AntigravityInstallation.ts`, `auth.ts` and `antigravityAuthSupport.ts`; and the generic ACP adapter in `packages/provider-acp/src/server/adapter.ts` (split by concern into `adapter/`; see [the adapter layout](README.md#adapter-layout)).

## At a glance

|               |                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Runs as       | `agy acp`, over stdio                                                                                                          |
| Installation  | The user's own `agy` when one is on the PATH; otherwise Simplcode downloads and installs the CLI itself                       |
| Sign-in       | In the app: a Google account link, then paste back the code                                                                    |
| Access levels | ask, edits, full, and auto when the account offers it                                                                          |
| Scope         | Simplcode serves the agent's file reads, which are limited to the chat's `work/` folder and the chats folder (for attachments) |
| Attachments   | Images, audio, PDF and text inline when the agent supports them; paths otherwise                                               |
| Subagents     | Native, including swarms; background commands wake the agent                                                                   |
| Plan mode     | Off                                                                                                                            |
| Usage limits  | Token totals from `agy`'s databases; quota errors detected from its log                                                        |
| Tests         | Unit tests for support, protocol, driver, provider, auth and installation                                                      |

## How it runs

Simplcode runs `<agy> acp --gemini-dir <home> --app-data-dir antigravity-acp` and speaks ACP over stdio. The environment is built from scratch, with Google credentials and project variables stripped. Each process gets its own temp folder.

The binary is the `binaryPath` setting, else `agy` on the PATH, else Simplcode's managed install. A user who installed Antigravity themselves gets the same `agy` they use directly; Simplcode never edits the PATH. When there is none, Simplcode installs it itself: it downloads from Google's update manifest, checks the SHA-512, unpacks it under `<baseDir>/tools/antigravity-acp/`, locks the files against the CLI's own updater and does a test handshake. Update checks run at most hourly. Versions below 1.5.1 are refused, as are versions the model manifest marks broken.

The health probe never launches `agy`, because each launch unpacks about 1 GB.

## Used only as a coding agent

Simplcode runs Antigravity the way an IDE does: as the agent in a chat. It never makes one-off model calls through it (thread titles, the organizer), because Google doesn't allow an Antigravity subscription to be used as a cheap model API from other tools. So its `textGeneration` always fails (`noTextGeneration.ts`) and its snapshot says it can't generate text, which keeps the engine from falling back to it when Claude is unavailable. The throwaway session that lists models sends no prompt.

## Data and resume

Simplcode is a client of the user's own Antigravity, the way it is of Claude Code. The home (`--gemini-dir`) is the instance's `homePath` setting, else the user's real `~/.gemini`, so everything set up in Antigravity applies in Simplcode too: MCP servers (`config/mcp_config.json`, which `agy mcp add` writes), plugins, skills, `AGENTS.md`, `GEMINI.md` and hooks. Set `homePath` to keep another account separate, like Claude's `homePath`.

Simplcode's app data lives inside the home at `antigravity-acp/`, apart from the CLI's own `antigravity-cli/`: its sign-in, the `settings.json` it writes for the selected sign-in method, and its conversations as `antigravity-acp/conversations/<id>.db` plus `brain/<id>/`. Only that folder is made private (0700); the home itself is left as it is. Sessions resume with `session/resume`, which doesn't replay history.

Simplcode's own records for an instance (the access modes the account last offered) stay under `<stateDir>/providers/antigravity/<hash>/`. Earlier releases kept a private home there; on start, its `antigravity-acp/` moves into the home (unless the home already has one) and a link is left at the old path, so existing chats resume and the sign-in carries over.

## Sign-in

Sign-in is needed when `agy` returns certain errors (ACP `-32000`, or `-32603` starting "No browser is available here"); status turns signed in only when a session actually starts. The Google account flow forces the CLI into "SSH mode", runs `agy acp --login`, and shows the user the `accounts.google.com` link; the user opens it and pastes back the code from the callback page. Methods are personal or business Google accounts, a Gemini API key, or Agent Platform. `/logout` signs out.

Sign-ins share one OS keyring entry, which is why the SSH-mode path is used.

## Models

The model list comes from the live session's model option, refreshed by a throwaway session that also learns each model's thinking levels. The bundled model manifest is the fallback, with `gemini-3.8-flash-high` as the default. Thinking level is a separate option.

## Access

`agy` rejects its own `yolo` and `auto_edit` modes, so it runs in `default` and asks before acting, and the engine answers from the session's access level:

| Simplcode | What happens                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| ask       | The user is asked; reads are always allowed                                                                |
| edits     | Edits inside the session's folders are allowed; the user is asked about everything else                    |
| auto      | `agy`'s own auto mode, offered only when the account has it; every request it still sends reaches the user |
| full      | Everything is allowed                                                                                      |

## Approvals and questions

Requests arrive as `session/request_permission`. Decisions: allow, allow for this thread (with any security warning `agy` attaches), decline and cancel. Requests with ids starting `interaction_` become single-choice questions, and `ask_question` forms are supported too.

## Folders

The working folder is the session's scratch folder. Simplcode serves the agent's file reads itself, and allows only the working folder and the attachments folder (symlinks resolved, 8 MiB cap). Extra folders aren't included, though they're passed as `additionalDirectories` when `agy` supports that. Simplcode doesn't advertise file writes or a terminal.

This conflicts with agents finding your projects anywhere: it's unclear whether `agy` falls back to its own reader for files outside the scratch folder. Check this when folders are built.

## Attachments

Sent inline only when `agy` advertises support: images (bmp, jpeg, png, webp) up to 10 MiB, audio up to 20 MiB, PDFs as links, and UTF-8 or UTF-16 text up to 1 MiB, with 50 MiB in total. Pasted text, binary files and anything else go by path.

## Subagents and background work

Native subagents and swarms are supported. Their timelines are read from `agy`'s own transcripts and databases. Background commands and scheduled wake-ups outlive the prompt and wake the agent later, with a 30-minute hold in case `agy` drops the update.

## Plan mode

Off. `agy` offers a `plan` session mode, but the engine has no plan mode, so the ACP adapter never switches to it, and plans `agy` sends as a document (rather than as steps) aren't shown. The sessions interface refuses prompts that start with `/plan`, so users can't reach `agy`'s own command. Unclear whether `agy` can enter plan mode on its own.

## Steering and interruption

From 1.5.0, a message sent mid-turn steers the running turn. Once the prompt has ended, only Stop sends `session/cancel`, because cancelling kills running commands. A prompt with no updates for 15 minutes fails, and the agent is replaced.

## Usage limits

Token totals are summed from `agy`'s SQLite conversation databases. Quota and rate-limit errors are detected from the session log and reported as usage limits.

## Instructions

Simplcode's runtime note travels in the prompt: on the first message and whenever it changes, and again after a compaction. Each session also receives Simplcode's `/mcp` tool server as the `simplcode` HTTP MCP server (via `acceptsUnadvertisedHttpMcp: true`, since `agy` omits `mcpCapabilities` from `initialize` while still accepting HTTP MCP servers; pre-approved outside read-only sandboxes), and its guidance (`packages/provider-core/src/server/orchestrationInstructions.ts`) joins the prompt instructions. Antigravity's system-prompt append is plumbed but unused. Compaction sends `/compact` when `agy` supports it.

## Quirks

1. `agy` never completes a subagent's file view, so reads Simplcode served are reported as complete ("read repair").
2. `update_steps` tool calls become plan updates.
3. Hidden upstream errors (a chat message plus end of turn) are detected from `agy`'s database.
4. `AGY_CLI_DISABLE_AUTO_UPDATE` must be `"true"`, not `"1"`.
5. IPv6 is required, and kernels with large memory pages fail.
6. Edits made under full access report no changed lines.

## Tests

- Unit tests: ACP support, protocol, turn outcomes, edit locations and auth, in the package. The driver (against `apps/server/scripts/acp-mock-agent.ts`), status and installation tests run in `apps/server/src/provider/`, against the server's real host.
- The generic ACP adapter has no direct test; only its helpers do.
- There are no Antigravity replay fixtures.
