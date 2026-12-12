# Codex

OpenAI's Codex CLI, driven through its app server. Facts here are as of 2026-12-12, from the adapter re-ported from T3 Code at the engine's pinned commit. simplkode hasn't yet run a real Codex session.

Main code: `packages/provider-codex/src/server/` (`driver.ts`, `status.ts`, `adapter.ts`, `textGeneration.ts`, `usage.ts`, `usageLimits.ts`), built on `packages/effect-codex-app-server` (the app-server protocol, its generated schema, a client and a replay driver). `src/server.ts` exports what the server wires: the driver and the app-server client factory. `src/setup.ts` has the integration-center driver (install with `npm install -g @openai/codex`, sign in with `codex login`).

Unlike Claude's, this adapter stays one file, close to upstream, so T3's fixes can be pulled.

## At a glance

|               |                                                                                    |
| ------------- | ---------------------------------------------------------------------------------- |
| Runs as       | `codex app-server`, one process per session, spoken to over stdio JSON-RPC         |
| Sign-in       | The person's own Codex: a ChatGPT plan or an OpenAI API key, through `codex login` |
| Access levels | ask, edits, auto and full, mapped to Codex's approval and sandbox policies         |
| Scope         | Codex's own OS sandbox (read-only, workspace write or full access)                 |
| Attachments   | Images inline; documents as extracted text, with their paths                       |
| Subagents     | Codex's native subagent threads                                                    |
| Plan mode     | Off: simplkode has no plan mode                                                    |
| Usage limits  | From Codex's rate-limit notifications; token usage read from its session logs      |
| Tests         | Unit tests in the package; no replay fixtures                                      |

## How it runs

The binary comes from the `binaryPath` setting (default `codex`), started as `codex app-server` with the `launchArgs` setting appended (`codexLaunchArgs.ts`). Its home is `homePath` (default `$CODEX_HOME` or `~/.codex`). With `shadowHomePath` set, simplkode runs Codex in a shadow home that links to the shared one but keeps its own `auth.json`, so one Codex install can sign in to a second account (`CodexHomeLayout.ts`).

Codex in managed mode (T3's hosted Codex) is refused: simplkode always runs the person's own install.

## Access

| simplkode | Codex approvals              | Codex sandbox   |
| --------- | ---------------------------- | --------------- |
| ask       | `untrusted`                  | read-only       |
| edits     | `on-request`                 | workspace write |
| auto      | `on-request`, Codex reviewer | workspace write |
| full      | only MCP prompts             | full access     |

Access can change mid-session; it applies from the next turn.

## Instructions

Each turn carries `additionalContext` entries (`CodexDeveloperInstructions.ts`): `simplkode_orchestration` (the delegation guidance, when the session has simplkode's tool server), `simplkode_runtime` (harness, model and effort) and `simplkode_workspace` (the session's folders). Codex caps each entry, so they're kept under 4,000 bytes.

## Delegation tools

simplkode's tool server is registered twice. `simplkode` has every tool but `delegate_task`, which lives alone on `simplkode-direct`, kept out of Codex's Code Mode: there a blocking delegate wait runs as a nested call the model keeps polling, and on its own server it's a plain tool call.

## Removed from upstream

What simplkode cut from the engine is cut here too: forks, proposed plans and plan text, MCP apps, app context, agent feedback, browser and device tools, feedback uploads, MCP sign-in, reading thread snapshots, port discovery, usage history and managed Codex (with its installer, `CodexInstallation.ts`).

## Tests

`pnpm --filter @mp-lb/simplkode-provider-codex test` and `pnpm --filter @mp-lb/simplkode-effect-codex-app-server test`. T3's Codex replay fixtures weren't restored: their recorded turn context and scenarios (forks, plans, MCP apps) no longer match. For a real run, sign in with `codex login`, then `pnpm --filter @mp-lb/simplkode-server e2e codex`.
