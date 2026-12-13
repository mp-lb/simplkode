# Claude

Claude Code, through the Claude Agent SDK. It's the priority provider (see [sessions-interface.md](../sessions-interface.md#claude-comes-first)). Facts here are as of 2026-11-28, from the ported adapter.

Main code: `packages/provider-claude/src/server/`: `driver.ts` and `status.ts` (the driver and status), `adapter.ts` with `adapter/` (the adapter, split by concern; see [the layout](README.md#claudes-adapter)), `usageLimits.ts` and `resetCredits.ts`, and `ClaudeHome.ts`, `ClaudeExecutable.ts`, `skills.ts` and `ClaudeModelCatalog.ts`.

## At a glance

|               |                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| Runs as       | The Agent SDK's `query()`, in the server process, driving the installed `claude` CLI as a child process |
| Sign-in       | Not in the app: the user runs `claude auth login`                                                       |
| Access levels | All four: ask, edits, auto, full                                                                        |
| Scope         | Not enforced yet. Claude can enforce all three scopes (write-blocking settings plus its sandbox)        |
| Attachments   | Images (gif, jpeg, png, webp) and PDFs inline; other files by path                                      |
| Subagents     | Native, shown as child threads; background tasks wake the agent                                         |
| Plan mode     | Off: its plan tools are disallowed                                                                      |
| Usage limits  | Five-hour and seven-day windows, live updates, reset credits                                            |
| Tests         | 20 Claude replay fixtures plus shared ones, run by `ClaudeReplayFixtures.integration.test.ts`           |

## How it runs

The server calls the SDK's `query()` (SDK 0.3.321). The SDK runs the CLI as a child process; the adapter spawns it through its own `spawnClaudeCodeProcess`, which on Unix wraps it in a process group so the whole tree dies with the server. There's one long-lived CLI process per thread, fed from a prompt queue.

The SDK's bundled CLI is never used: the `binaryPath` setting (default `claude`) is always passed as `pathToClaudeCodeExecutable`. On Windows, `.cmd` and `.ps1` shims are resolved to the real executable.

Versions are checked with `claude --version`, and each model in the model manifest can carry a minimum and maximum CLI version, which drives upgrade messages. When the CLI is updated, the running process is replaced.

## Data and resume

Claude's data lives in `~/.claude`, or the instance's `homePath` setting, or an inherited `CLAUDE_CONFIG_DIR`. A custom home is passed as `CLAUDE_CONFIG_DIR` rather than `HOME`, so macOS Keychain sign-in keeps working.

The engine generates each session's id. The first turn sends it as `sessionId`; later turns `resume` it. On resume the engine reads the session's history and sets `resumeSessionAt` to cut off trailing "Request interrupted" rows. A missing transcript fails with `ClaudeConversationNotFoundError`.

## Sign-in

There's no sign-in flow in the app. The driver has no auth controller, so the auth service reports that Claude doesn't support sign-in. Status comes from a probe `query()` that reads the account fields of the init message. Only "no token source, no API key, no email, no subscription" counts as signed out; Bedrock and custom `ANTHROPIC_BASE_URL` setups count as signed in. A signed-out user is told to run `claude auth login`.

## Models

The model list comes from the bundled `packages/provider-core/src/server/model-manifest.json`, merged with the models the CLI reports. The default is `claude-opus-5-5`. Options include effort (low to max, plus `ultracode` and `ultrathink`), fast mode and context window. Thinking summaries are on unless the user's settings turn them off.

The manifest is refreshed hourly from T3 Code's GitHub repository (`apps/server/src/provider/ModelManifest.ts`), so simplkode's model list currently depends on T3's.

## Access

| simplkode | Claude permission mode                                      |
| --------- | ----------------------------------------------------------- |
| ask       | `default`                                                   |
| edits     | `acceptEdits`                                               |
| auto      | `auto`                                                      |
| full      | `bypassPermissions`, with `allowDangerouslySkipPermissions` |

If the user's Claude settings disable bypass mode, full falls back to auto, and auto falls back to default when that's disabled too. Launch arguments (`--permission-mode`, `--dangerously-skip-permissions`) override the mapping. Claude refuses bypass mode as root; that surfaces as `ClaudeCodeRootRefusalError`.

Under full access, Claude can write anywhere the user's account can. See [Permissions follow Claude Code](../sessions-interface.md#permissions-follow-claude-code).

## Approvals and questions

`canUseTool` turns each permission request into an approval, and `AskUserQuestion` into questions. Decisions: allow once, allow for the session (Claude's suggested rules retargeted to the session), deny (optionally with feedback), and cancel (deny and interrupt). There's no persistent "always allow".

## Folders

The session's working folder is its chat's `work/` folder. `additionalDirectories` holds the working folder, any extra workspace folders, the chats folder (where sent attachments live) and `--add-dir` launch arguments. Claude's session id is the session's own id, so its transcript is `<id>.jsonl`. Claude's own sandbox isn't configured. For scope, see [Permissions follow Claude Code](../sessions-interface.md#permissions-follow-claude-code).

## Attachments

- Images: gif, jpeg, png and webp, sent inline; other image types are rejected.
- PDFs: sent inline as documents, up to 20 MB each and 28 MB or 100 pages per thread.
- Everything else: passed as a path in the prompt.

## Subagents and background work

Claude's own subagents become child threads. Claude runs background commands, monitors and scheduled wake-ups and wakes the agent when work finishes. The adapter tracks their lifecycle from Claude's task events and infers monitor events when Claude sends no notification.

Claude calls `background_wait` with the native IDs of commands or monitors it needs before continuing. The tool is visible only to providers with `tools.supportsBackgroundWait`. It marks live tasks on the caller's active provider thread. It never starts a process or schedules a second wake. A plain background sleep and a Monitor are marked automatically. An ordinary command left running, such as a dev server, leaves the chat idle. The mark survives roster refreshes and clears on completion, cancellation or an explicit `waiting: false`. An unknown ID cannot create a wait.

When the turn ends, the sidebar moves a marked chat to Waiting and shows its task descriptions. A task marked `needsUserAction: true` instead gets the same attention as a question. The alert under the composer shows the pending work, timer wake times and lock queue positions. `E2E_SCENARIOS=backgroundWait` exercises the live Claude path without naming the tool in the test prompt.

## Undo

Not wired up yet. Claude Code can restore files itself: with the SDK's `enableFileCheckpointing` option it backs up each file before changing it, and `Query.rewindFiles(userMessageId)` puts the files back as they were at that message (`dryRun` previews it). As far as known, it only tracks edits made by Claude's own file tools, not files changed by shell commands. This is how simplkode will restore files when rewinding ([Undo comes from the harness](../sessions-interface.md#undo-comes-from-the-harness-not-from-git)); the engine rewinds the conversation itself.

## Plan mode

Off ([No plan mode](../sessions-interface.md#no-plan-mode)). Every query disallows Claude's `EnterPlanMode` and `ExitPlanMode` tools (`CLAUDE_PLAN_MODE_TOOLS`), so the agent can't enter plan mode itself, a `--permission-mode plan` launch argument is ignored, and the sessions interface refuses prompts that start with `/plan`. The engine has no plan mode to ask for and no proposed plans. The replay testkit leaves the two tools out when comparing query options, since the recordings predate this.

## Steering and interruption

A message sent mid-turn goes into the live CLI process with priority `next`, because `now` would cancel tools in flight. Foreground subagents are moved to the background first, waiting up to 5 seconds. The steer counts as delivered when the CLI echoes it back.

Stop calls `interrupt()` with a 10-second timeout, then closes the session. If the CLI still hasn't exited, the user is offered a force stop.

## Usage limits

A probe reads the five-hour and seven-day windows, and live `rate_limit_event` frames update them. Reset credits call Anthropic's OAuth usage and reset endpoints with the token from `.credentials.json`, so they don't work on macOS, where the token is in the Keychain.

## Instructions

The system prompt is Claude Code's preset plus an appended part: simplkode's runtime note (`packages/provider-core/src/server/runtimeInstructions.ts`) and any `--append-system-prompt` launch arguments. Each session also gets simplkode's tool server as the `simplkode` MCP server (the delegation tools `delegate_task`, `task_status` and `task_cancel`, `request_secret`, the draft tools `create_draft`, `update_draft` and `delete_draft`, the session tools `read_session` and `update_session`, and `lock`, all pre-approved (only `read_session` in read-only sandboxes); `request_secret` and `create_draft` are marked to load without ToolSearch), registered after the CLI starts so its credential stays out of the command line, with a 65-minute tool timeout since `request_secret` can wait up to an hour. The appended part then carries simplkode's guidance for those tools (`packages/provider-core/src/server/orchestrationInstructions.ts`). Claude loads the user's own MCP configuration itself, and MCP elicitations from those servers become approval requests. While a goal is active, a Stop hook ends the turn instead of re-prompting when a delegated task's result will wake the thread.

## Quirks

1. A CLI that fails at startup explains itself only on stderr. Only the root refusal and "conversation not found" are surfaced; other errors only reach the logs.
2. A state machine around prompt echoes decides which results belong to which turn.
3. Output held back during a turn is released when a permission prompt appears, except for `ExitPlanMode`.
4. The engine passes the thread title so Claude skips its own naming request.
5. `/compact` is special: its output isn't a reply, and a compaction that hits a usage limit fails the turn.
6. Environment variables from a parent Claude session are stripped, along with `ELECTRON_RUN_AS_NODE`.
7. Bash removal-safety prompts under bypass mode are denied automatically, with guidance.
8. A model or setting change that needs a new CLI process is refused while background work runs.
9. A model name that matches an alias is pinned through `ANTHROPIC_DEFAULT_*_MODEL`.
10. Claude runs with `CLAUDE_CODE_ENTRYPOINT=simplkode` (`ClaudeHome.ts`) unless the instance or the user's settings name another. Claude Code accepts any value: it acts only on the entrypoints it knows (such as `claude-desktop`, `sdk-ts` or `remote*`) and treats the rest like the SDK.

## T3 leftovers to remove

- The model manifest's refresh from T3's repository. Its entries key on T3 Code's version (`t3CodeRange`), which is why the server keeps T3's version number.

## Tests

- `apps/server/src/engine/testkit/ClaudeReplayFixtures.integration.test.ts` runs every Claude replay fixture through the real engine: 20 `claude_*` fixtures plus Claude variants of the shared ones (turns, steering, rollback, usage limits, web search, interruption, tool calls). One fixture is skipped; see `SKIPPED_FIXTURES` in `ProviderReplayFixtures.ts`.
- Unit tests cover the executable lookup, home folder, maintenance, skills, usage limits, reset credits, the model catalog and model options. The adapter itself has no unit test file; the replay fixtures cover it through the engine (`engine/testkit/ClaudeAdapter.testkit.ts`).
- `pnpm --filter @mp-lb/simplkode-server e2e` runs real sessions against the installed CLI.
