# Integrations

The integration center is where you install and connect what simplkode works with, and turn on optional integrations. It is split into three sections:

- **Agents**: coding agent providers (Claude Code, Codex, OpenCode, Antigravity) — installs their CLIs, signs you in and out, and tests that chats can start with them.
- **Quick chats**: API keys for quick chat providers (OpenAI, Anthropic, OpenRouter); see [Quick chats](quick-chats.md).
- **Other integrations**: optional integrations that are off by default and explicitly enabled via a toggle in `AppSettings.integrations` (starting with Zapper).

## In the app

The toolbar's integrations button (next to repos) or `mod+shift+,` opens the integration center (`apps/renderer/src/integrations/`), a full-size dialog with an **Agents** section and an **Other integrations** section. The **Agents** grid shows one card per provider: its logo, name and description, a status badge (Ready, Not installed, Not signed in or Not ready), its version, what's wrong when it isn't ready, and what's offered now as buttons, the next step first. [Onboarding](onboarding.md)'s first step shows only the agent cards (quick chat keys behind an opt-in link), and the model picker has a **Set up agents** item that opens the center (even when no agent is ready, so the picker is never a dead end).

Running an action shows its progress on the card, with a Stop button. Anything it needs from the user appears there too: the page it opened in the browser (with a link in case it didn't open), the command it opened a terminal for (with a copy button, or as the command to run when no terminal could be opened), a field for a code, and the command output, folded away. When it ends, the card says how it went until dismissed. Runs are kept outside the dialogs (`integrationRunsAtom.ts`, `useIntegrationRuns.ts`), so closing the center doesn't stop one, onboarding shows the same runs, and the toolbar's [job center](app.md#job-center) lists them, and can stop one, from any screen.

## Two layers

- **The system layer** (`packages/system`): this machine, done the right way on each OS: running installers, finding programs, opening a browser or a terminal. Anything it can't do on this OS fails as `unsupported_platform` (see [Running the user's commands](app.md#running-the-users-commands)).
- **Integration drivers**, built on it, one per integration. They follow the providers' and repo types' pattern:
  - `packages/integration-core` (`@mp-lb/simplkode-integration-core`): the contract, `IntegrationDriver`, and the helpers drivers share (`runScript`, `runInTerminal`, `openPage`, `signInInTerminal`).
  - Each provider's driver lives in its own package, as its `setup` entry: `@mp-lb/simplkode-provider-claude/setup`, `…-opencode/setup`, `…-antigravity/setup` and `…-quickchat/setup` (one driver per quick chat provider). Drivers never import the server.
  - `apps/server/src/app/integrations/integrationDrivers.ts` registers every driver by id; the record's type makes each `IntegrationId` (in `packages/app`) need one.

A new integration is a driver implementing `IntegrationDriver`, its id added to `IntegrationId`, and the driver registered in `integrationDrivers.ts`.

## What a driver does

A driver has an id, a name, a one-sentence description, a kind (`"agent"` or `"quick_chat"`, which the app's `Integration` carries so the center can put it in its section), and up to three steps: **install**, **sign in** and **sign out**. Each step lists the platforms it knows how to run on (it isn't offered on the others), and may set its own button label and when it's offered. Otherwise:

| Action   | Offered when                       |
| -------- | ---------------------------------- |
| Install  | It isn't installed                 |
| Sign in  | It's installed but not signed in   |
| Test     | It's installed (every platform)    |
| Sign out | It's signed in                     |

How an integration stands, and testing it, are the engine's, so drivers leave them out. A step gets a context (`IntegrationContext`) to report progress and output, ask the user for something (such as a code), check its provider, wait until its provider gets somewhere (such as signed in), and use the engine's own sign-in and sign-out where the provider has one.

Steps that need a person, such as an interactive sign-in, open a terminal window with the command in it (`runInTerminal`). If no terminal can be opened, the user is shown the command to run. Uninstalling isn't offered.

| Integration | Install                                                                 | Sign in                                                                    | Sign out           |
| ----------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------ |
| Claude Code | Anthropic's native installer (`~/.local/bin`)                           | `claude auth login` in a terminal, then waits until the engine sees it     | `claude auth logout` |
| Codex       | `npm install -g @openai/codex`                                          | `codex login` in a terminal (ChatGPT plan or OpenAI API key)               | `codex logout`     |
| OpenCode    | OpenCode's installer (`~/.opencode/bin`), npm on Windows                | "Connect a model provider": `opencode auth login` in a terminal; always offered, as OpenCode works without it | Not offered        |
| Antigravity | The engine's own installer (downloads, checks and test-runs Google's release) | The engine's Google sign-in: opens Google's page, asks for the code it shows | The engine's sign-out |
| OpenAI, Anthropic, OpenRouter | None: always installed | "Add API key": the engine's sign-in asks for the key (a secret `prompt`), checks it by listing models and saves it | "Remove API key": the engine's sign-out deletes it |

Installers put CLIs where the user's shell profile may not reach yet, so the step adds that folder to the server's PATH (`addToPath`) for the engine to find it.

## The calls

| Call                | What it does                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `integrations`      | A live list of every integration: installed, version, signed in, ready, why not, and what's offered now. |
| `runIntegration`    | Runs one action, streaming `IntegrationEvent`s; stopping the stream stops it.                     |
| `answerIntegration` | Answers a running action's prompt.                                                               |

A run starts with `started` (its id, for answering prompts) and ends with `done` or `failed`. In between: `progress` (what it's doing), `output` (a command's output), `url` (a page it opened, or one to open), `terminal` (a command it opened a terminal for, or one to run) and `prompt` (it's waiting for an answer). Afterwards the provider is checked again, so the list shows how it went.

## The engine side

Engine types stay inside `apps/server/src/sessions` ([the three layers](../../AGENTS.md)): the integration center reaches the engine through translated operations on `makeEngine`:

- `providerStates`: how each provider stands (`toProviderState`), now and whenever the engine's view changes;
- `checkProvider`: checks a provider again, such as after installing its CLI;
- `testProvider`: checks it and loads its models where it can. For Antigravity that starts a session with no prompt, which is how it learns it's signed in; until then it's never ready. For a quick chat provider it lists the key's models;
- `signInProvider` and `signOutProvider`: the engine's own sign-in (`ProviderAuthService`), which opens the sign-in page and asks for anything it needs back.

Antigravity is only ever used as a coding agent (see [its page](providers/antigravity.md#used-only-as-a-coding-agent)); testing it sends no prompt.

## Zapper

Zapper is an optional integration (`AppSettings.integrations.zapper`, off by default) enabled from the **Other integrations** section of the integration center.

When enabled, a chat's header (`apps/renderer/src/sessions/zapper/SessionZapper.tsx`) checks the chat's linked repos through `zapperOverview`. If at least one repo's working folder (its worktree if the chat uses one, otherwise its checkout) has a `zap.yaml` or `zap.yml`, Zapper controls appear in the chat header: running service status, start/stop toggle, searchable tasks menu, links menu, and a **More** button that opens the full Services & Tasks modal. With one Zapper repo, that bar sits straight in the header after a divider. With more, a lightning-bolt button opens a dropdown with one tile of those controls per repo.

On the server (`apps/server/src/app/zapper/`), the calls are scoped to each session's linked repos and use `@mp-lb/zapper-sdk`:

| Call             | What it does                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `zapperOverview` | Reads service status, links and tasks for each repo in a session that has a zap file (empty when off).   |
| `zapperCommand`  | Runs `up`, `down`, `restart` or `task` (with validated service/task targets and params) in one repo.     |
| `zapperOpenLink` | Verifies the URL belongs to that repo's Zapper links (`http:`/`https:`) and opens it via `openUrl`.      |
