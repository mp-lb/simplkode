# The app's own layer

The sessions interface is kept low level: it runs agents and knows nothing about how the app organises them (see [the split](sessions-interface.md#its-a-library)). What the app knows about sessions that sessions don't need to lives in the app's own layer, beside the interface:

- `packages/app` (`@mp-lb/simplcode-app`): the app's calls (`AppRpcs`) and data, and `makeAppClient`.
- `apps/server/src/app`: answers them at `GET /app`, a WebSocket signed in the same way as `/sessions` (both use `rpcSocket.ts`). Its tables start with `app_`, and the engine never reads them.
- `apps/renderer/src/sessions/sidebar`: the sidebar that uses them.

## Session labels

Each session can carry two labels:

- `snoozedUntil`: when its snooze ends, as an ISO 8601 timestamp in UTC, or null. That's all a snooze is: no start time or duration is kept. Snoozing for 2 hours stores now plus 2 hours; "Tomorrow morning" stores 9:00 tomorrow in the user's time zone, converted to UTC. A snooze whose time has passed counts as none, so nothing has to clear it.
- `settled`: whether the user is done with the session for now.

They're exclusive: snoozing unsettles a session, and settling wakes it. Replying to a session clears both, which brings it back to active.

| Call     | What it does                                                             |
| -------- | ------------------------------------------------------------------------ |
| `labels` | A live list of every session's labels. Unlabelled sessions are left out. |
| `snooze` | Snoozes a session until a time, or wakes it with null.                   |
| `settle` | Settles or unsettles a session.                                          |

A session with neither label has no row in `app_session_labels`.

## The sidebar

Sessions sit under four headings, as in T3 Code. Each heading expands and collapses, and the app remembers which are collapsed (settled starts collapsed). Empty headings other than active are hidden.

| Section | Holds                                                     | Order                      |
| ------- | --------------------------------------------------------- | -------------------------- |
| Active  | Everything else, including sessions waiting for an answer | Most recently active first |
| Working | Sessions whose agent is running                           | Most recently active first |
| Snoozed | Sessions whose snooze hasn't ended, even if running       | Soonest to wake first      |
| Settled | Settled sessions, even if running                         | Most recently active first |

A session goes to the first section that fits, in the order snoozed, settled, working, active. The sidebar wakes itself when the next snooze ends, so the session moves back without a refresh.

Each row's menu snoozes (1 hour, 3 hours, tomorrow morning, next week) or settles the session.

## The toolbar and keyboard shortcuts

A toolbar runs across the top of the window, under a dev build's banner. It holds app-wide things: for now the keyboard shortcuts and settings buttons (settings is a placeholder).

Shortcuts use [react-hotkeys-hook](https://react-hotkeys-hook.vercel.app). `mod` is ⌘ on macOS and Ctrl elsewhere. Every shortcut is listed once, in `apps/renderer/src/shortcuts/shortcuts.ts`, which both the handlers and the shortcuts dialog read; add new ones there.

- **Anywhere** (even while typing): focus the sidebar (`mod+1`) or the chat (`mod+2`), new chat (`mod+n`), show shortcuts (`mod+/`), settings (`mod+,`).
- **In the sidebar**, while it has focus: `j`/`k` (or the arrows) move between chats, opening each; Tab and Shift+Tab move between sections, opening a collapsed one; Enter or `l` goes to the chat.
- **In the chat**: Escape goes back to the sidebar. Otherwise the chat is for typing.
