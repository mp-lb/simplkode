# Quick chats

A quick chat asks a model a question without an agent: no harness, no working folder, no tools, so nothing can touch files. It is a session like any other. It runs on the same engine, shows in the same feed, and has a label, tags, notes and pins. It never has repos.

What makes a session a quick chat is its provider's kind: `quick_chat` rather than `agent`, on the sessions `Provider` and the app's `Integration`. The providers are **OpenAI**, **Anthropic** and **OpenRouter**, each a model API the user brings their own key for. Any combination of keys works. How they sign in, list models and stream answers is in [the quick chat providers](providers/quickchat.md).

## Providers and models

Each provider lists the models its key can use. The model picker shows each model with the provider it goes through, so the same model can appear twice (Claude through Anthropic and through OpenRouter, say). That's intended: the user picks whichever they want.

Keys are added in the integration center's **Quick chats** section (`IntegrationList kind="quick_chat"`). The key is asked for in a password field and checked by listing models. It is kept in the server's credential store, never in settings, logs, the transcript or the feed.

## Starting one

Agents are the heart of the app, so starting a quick chat stays out of their way. Being a quick chat is a top-level choice for a new chat, like scheduling it, so its toggle (`KindToggle`) is a small icon button in the new chat's header, beside the schedule button. Its tooltip just says "Quick chat", like the header's other buttons, and **New quick chat** (`mod+shift+n`) opens a new chat already switched on. The choice itself isn't saved as a default. Turned on, the new chat:

- takes a quick chat model, defaulting to `lastQuickChatModelAtom` (saved through the same "save as default" banner agents use), and its model picker offers only quick chat models;
- drops its repos and worktrees, and hides them and the access picker.

Turned off, the model, repos and worktrees go back to the organizer's picks. If no quick chat model is available, both the toggle and the shortcut open quick chat setup. After connecting a provider, continue with the current draft (toggle) or a new quick chat (shortcut). Cancelling leaves the current screen unchanged.

A quick chat isn't prepared: the organizer doesn't run for it, and unless the user names it, its label is the start of its message, cut at a word to at most 40 characters (`quickChatLabel`). So it can always launch straight away, and its label field asks to "Name this chat". The organizer offers only agent models, and leaves repos empty if the chat's model is a quick chat one.

Once a quick chat is open, its composer has no access picker. A message sent while it answers is queued, as quick chats can't be steered.

## No repos

A quick chat never has repos, so none linger from before it became one. The server holds to that wherever a chat's repos are saved: a draft saved from the app or made over MCP loses its repos and worktrees when its model is a quick chat one (`withoutQuickChatRepos`), and setting a quick chat session's repos leaves it with none.

## In the sidebar

Quick chats have their own **Quick chats** section near the top, under Pinned, latest interacted with first. Whether a quick chat is answering hardly matters, so they aren't split into idle and working. Pinned, snoozed and archived quick chats go to those sections like any chat, and the tag filter applies to them too (`sortIntoSections`).

## Shared chat parts

The feed is the agents' feed, since a quick chat provider emits the same events as any provider. The parts both kinds of chat use live in `apps/renderer/src/chat/`: the transcript scroller (scroll follow, remembered places, the chat width setting), the footer, and the composer's frame, text box and Stop/Send button.
