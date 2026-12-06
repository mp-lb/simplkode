# Quick chats

A quick chat asks a model a question without an agent: no harness, no working folder, no tools, so nothing can touch files. It is a session like any other. It runs on the same engine, shows in the same feed, and has a label, tags, notes and pins. It never has repos.

What makes a session a quick chat is its provider's kind: `quick_chat` rather than `agent`, on the sessions `Provider` and the app's `Integration`. The providers are **OpenAI**, **Anthropic** and **OpenRouter**, each a model API the user brings their own key for. Any combination of keys works. How they sign in, list models and stream answers is in [the quick chat providers](providers/quickchat.md).

## Providers and models

Each provider lists the models its key can use. The model picker shows each model with the provider it goes through, so the same model can appear twice (Claude through Anthropic and through OpenRouter, say). That's intended: the user picks whichever they want.

Keys are added in the integration center's **Quick chats** section (`IntegrationList kind="quick_chat"`). The key is asked for in a password field and checked by listing models. It is kept in the server's credential store, never in settings, logs, the transcript or the feed.

## Starting one

Agents are the heart of the app, so starting a quick chat stays out of their way. The new chat composer has a small icon toggle (`KindToggle`) next to the access picker. Its tooltip says what it does. Turned on, the composer:

- offers only quick chat models, defaulting to `lastQuickChatModelAtom` (saved through the same "save as default" banner agents use);
- hides repos, worktrees and the access picker;
- launches with no repos.

Turned off, the model goes back to the organizer's pick. With no key saved yet, the toggle opens the integration center instead.

The organizer still picks a quick chat's label and tags. It offers only agent models, and leaves repos empty when the chat's model is a quick chat one.

Once a quick chat is open, its composer has no access picker. A message sent while it answers is queued, as quick chats can't be steered.

## In the sidebar

Quick chats have their own **Quick chats** section, below Working, latest interacted with first. Whether a quick chat is answering hardly matters, so they aren't split into idle and working. Pinned, snoozed and archived quick chats go to those sections like any chat, and the tag filter applies to them too (`sortIntoSections`).

## Shared chat parts

The feed is the agents' feed, since a quick chat provider emits the same events as any provider. The parts both kinds of chat use live in `apps/renderer/src/chat/`: the transcript scroller (scroll follow, remembered places, the chat width setting), the footer, and the composer's frame, text box and Stop/Send button.
