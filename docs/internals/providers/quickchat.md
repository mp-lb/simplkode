# Quick chats

Quick chat providers: OpenAI, Anthropic and OpenRouter, each a bring-your-own-API-key model with no harness. A quick chat is a session like any other, run by the same engine, but the provider only sends the conversation to a model API and streams its answer back. There are no tools, MCP servers, working folder or repos. Facts here are as of 2026-12-07.

Main code: `packages/provider-quickchat/src/`:

- `api/` talks to the three model APIs (`openAiApi.ts`, `anthropicApi.ts`, `openRouterApi.ts`, listed in `modelApis.ts`).
- `server/` holds the drivers (`makeQuickChatDriver.ts`, one per API in `quickChatDrivers.ts`), the snapshot (`status.ts`, `toSnapshot.ts`), sign-in (`auth.ts`), text generation and the adapter (`adapter.ts`, with `adapter/` beside it).
- `setup/` holds the integration drivers (`makeQuickChatIntegration.ts`).
- `src/server.ts` exports the drivers, `isQuickChatDriver` and their environment; `src/setup.ts` exports the integrations.

## At a glance

|               |                                                                                       |
| ------------- | ------------------------------------------------------------------------------------- |
| Provider ids  | `openai`, `anthropic` and `openrouter`; each has a default instance with the same id  |
| Runs as       | HTTPS calls to the model API; nothing to install                                      |
| Sign-in       | An API key, asked for in the integration center and checked by listing models         |
| Access levels | full only; there is nothing to approve                                                |
| Attachments   | Refused: the turn fails and asks for text instead                                     |
| Subagents     | None                                                                                  |
| History       | The engine's: each turn gets the thread's earlier messages and sends them all again   |
| Kind          | `quick_chat` on the sessions `Provider` and the app's `Integration`                   |
| Tests         | Unit tests for the reply's events, interrupts and failures, model lists and snapshots |

## Keys

The key lives in the server's credential store (`ProviderHost.credentials`, namespace `quickchat-<id>`, under the instance's id), never in settings, logs, the engine's records, the transcript or the feed. `apiKeyStore.ts` reads, saves and removes it.

Signing in uses the engine's own sign-in (`auth.ts`): one `credentials` method, `api-key`, whose interaction asks for one secret field, `apiKey`. The integration driver's **Add API key** step calls the engine's sign-in, which shows the field as a secret `prompt` in the integration center. The answer is checked by listing models before it is saved; a key the API rejects fails the step and isn't kept. **Remove API key** is the engine's sign-out, which deletes it.

The old quick chats screen kept keys under `quick-chat-key-<id>`; they aren't carried over, so a key is entered again once.

## Models

The snapshot is ready once a saved key lists models. The first model listed is the default.

- **OpenAI**: `GET /v1/models`, keeping chat models (`isOpenAiChatModel.ts`), newest first.
- **Anthropic**: the SDK's model list.
- **OpenRouter**: checks the key at `/api/v1/key`, since its model list is public, then lists `/api/v1/models` that answer in text.

With no key, the snapshot is a warning ("Add your OpenAI API key to use it.") and signed out. A failed check is an error, signed out only when the API rejected the key. `refreshModels` checks the key again.

## How a turn runs

The session runtime (`adapter/openQuickChatSession.ts`) sets `wantsConversationHistory`, so the engine puts the thread's earlier messages on each turn (`conversation`, from `startProviderTurn/loadConversation.ts`): what the user said and the model answered in earlier runs that weren't rolled back, leaving out failed and empty answers. `toChatTurns.ts` adds the new prompt and joins back-to-back messages from the same side, as some APIs want turns to alternate. Since the provider keeps nothing, a session resumes after a restart with nothing to recover; its native thread id is fixed (`quickchat:<thread id>`).

`adapter/runReply.ts` streams the answer as one plain assistant message, the way a harness's text reply arrives: the provider turn running, then the reply's node, message and turn item as text arrives (at most every 50 ms), then the turn's last state, the provider thread idle and reusable, and the terminal event. It ends:

- **completed** with the whole answer;
- **interrupted** when the engine stops it, keeping the text so far (the request is aborted);
- **failed** with the API's error as a readable message, or when the model gave no answer. A rejected key fails as a permission error.

Steering isn't offered, so a message sent while it answers is queued. Requests, rollback and compaction aren't supported.

## Text generation

`textGeneration.ts` asks the model once, with "Answer with JSON only." after the prompt, and decodes the reply, with a two-minute limit. The organizer offers only agent models, so it doesn't pick a quick chat model.

## Repos

A quick chat gets no repos. The organizer leaves repos empty and worktrees off when the chat's model is a quick chat one (`apps/server/src/app/quickChats/isQuickChatModel.ts`), and saving a draft or a session's repos holds to the same rule (see [Quick chats](../quick-chats.md#no-repos)). Tags still apply.
