# Quick chats

Quick chats are for asking a model a quick question without an agent: no harness, no working folder, no tools, so nothing can touch files. They sit beside agents' sessions and are kept apart from them on purpose: the sessions interface and the engine know nothing about them.

## Providers and models

A quick chat provider is a model API the user brings their own key for: **OpenAI**, **Anthropic** and **OpenRouter** for now. Any combination of keys can be saved. Each provider lists the models its key can ask, and the model picker shows every one of them with the provider it goes through, so the same model can appear twice (Claude through Anthropic and through OpenRouter, say). That's intended: the user picks whichever they want.

Keys are added in the integration center's **Quick chats** section. Saving a key first lists the provider's models with it, which checks the key; then it's stored in the server's secret store (`quick-chat-key-<provider>`), never in settings, chats or logs. Saved keys list their models again in the background when the server starts.

| Provider   | Models                                                     | Answers                                   |
| ---------- | ---------------------------------------------------------- | ----------------------------------------- |
| OpenAI     | `GET /v1/models`, chat models only (`isOpenAiChatModel`)    | Chat completions, streamed                |
| Anthropic  | The Anthropic SDK's model list (names and output limits)   | The SDK's streamed Messages API           |
| OpenRouter | `GET /api/v1/models`, text output only (key checked first) | Chat completions, streamed                |

A new provider is a `QuickChatDriver` (`apps/server/src/app/quickChats/drivers/`), its id added to `QuickChatProviderId` (`packages/app`), and the driver registered in `quickChatDrivers.ts`.

## Storage

Each chat is one JSON file in the data folder (beside `chats/`, which is agents'):

```
~/Documents/Simplcode/
  quick-chats/
    <chat id>.json    version, id, title, times, the last model asked, and every message
```

Files are written through a temporary file and renamed, one write at a time. An answer's text is kept in memory while it streams and written when it ends; an answer cut off by a restart loads as stopped, with the text written so far.

## Answers

`sendQuickChat` adds the question and an empty answer to the chat (creating the chat when it has no id), then streams the answer in the background, one fiber per chat (`makeQuickChatAnswers`), so it keeps arriving with no window open. Its text is shown at most every 50 ms. `stopQuickChat` interrupts it and keeps what arrived. A chat answers one question at a time. Failed and empty answers aren't sent back to the model with the next question.

## The calls

| Call                 | What it does                                                                        |
| -------------------- | ----------------------------------------------------------------------------------- |
| `quickChatProviders` | A live list of the providers: whether each has a key, its models, and any error.    |
| `setQuickChatKey`    | Saves a provider's key once the provider accepts it; null removes it.               |
| `quickChats`         | A live list of the chats without their messages, most recently updated first.       |
| `quickChat`          | One chat with its messages, live; ends when the chat is deleted.                    |
| `sendQuickChat`      | Asks a model a question, in a chat or a new one, and gives the chat's id.           |
| `stopQuickChat`      | Stops the answer arriving.                                                          |
| `deleteQuickChat`    | Deletes a chat for good.                                                            |

Failures are `QuickChatError`s: `not_found`, `no_key`, `invalid_key` or `failed`.

## In the app

Agents are the heart of the app, so quick chats stay out of their way: no tabs, just an icon toggle among the toolbar's icon buttons, whose tooltip says what it's for ("Quick chats: ask any model a quick question"). It's also in the command palette and the shortcuts list as **Toggle quick chats** (`mod+shift+o`). The toggle switches the window between agents and quick chats (`appScreenAtom`). Both screens stay mounted, so switching keeps each one's place; the agents screen's chat shortcuts stand down while it's hidden. "New chat" (and its shortcut) starts a new one of whichever kind is showing.

The quick chat screen (`apps/renderer/src/quickChats/`) has its own sidebar, a simple feed (questions and Markdown answers, each with its time and copy; an answer also shows the model that gave it) and its own composer. What both kinds of chat share lives in `apps/renderer/src/chat/`: the transcript scroller (scroll follow, remembered places, the chat width setting), the footer, the composer's frame, text box and Stop/Send button, and message Markdown, timestamps and copying. The model picker's popover (`ModelPickerPopover`) is shared too.
