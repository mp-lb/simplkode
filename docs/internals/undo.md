# Undo and redo

⌘Z undoes and ⌘⇧Z redoes the user's last undoable action (Ctrl on Windows and Linux). Archiving, snoozing, waking, pinning and unpinning a chat can be undone, and so can a section's **Archive all** and **Unpin all**, in one go (`chats.archived`, `chats.unpinned`, handled in `sessions/sidebar/useSectionActions.ts`).

In a text field they go to the app only while there's something to undo (or redo) and the user hasn't typed anywhere since the stack last changed; otherwise they undo and redo the typing (`undo/useUndoShortcuts.ts`). That matters because archiving opens the next chat, whose message box takes the cursor.

The code is in `apps/renderer/src/undo`, on Jotai like the rest of the renderer's state.

## How it works

- **Recording.** Every time the user does an undoable action, its code path records an event with `recordUndoAtom`: what happened, plus whatever undoing it needs. Events follow our event schema (`fm read shared/fssstack/standards/event-schema.md --store mp-lb/stackforge`): an `id`, an `eventType` like `chat.archived`, a `timestamp` and `details`. Archiving and pinning record just the chat's ID; unpinning also records where the chat sat among the pinned. Snoozing records the new snooze time and the earlier one (or none); waking records the snooze it ended. Unarchiving or unsnoozing doesn't pin a chat again.
- **Undo** pops the latest event and runs its handler's `undo`, which reverses it: unarchiving the chat and selecting it, putting back its earlier snooze and selecting it, snoozing a woken chat again, unpinning it, or pinning it back in its place. Undoing a pin leaves what pinning also did (waking or unarchiving the chat). The event moves to the redo stack.
- **Redo** doesn't replay the old event. It does the action again, through the same code path as if the user clicked the button, so anything that path does (moving the selection, a confirm dialog) happens again, and it records a new event. A new action clears the redo stack; a redo doesn't.
- **Handlers.** Whatever owns an action registers its handler for that event type with `useUndoHandler` while it's mounted. The sidebar owns archiving; the sidebar also owns snoozing (with handlers in `sessions/snooze/useSnoozeUndo.ts`), waking goes through `sessions/snooze/useWakeSession.ts`, and pinning through `sessions/pin/usePinSession.ts`, with its handlers in `usePinUndo.ts`. An event whose handler isn't mounted stays put, and undo does nothing.

The stack keeps the last 100 events in memory, for the window's lifetime.

## Adding an undoable action

1. Add its event to the `UndoEvent` union, with what undoing it needs in `details`.
2. Record it in the action's code path with `recordUndoAtom`.
3. Register its `undo` and `redo` with `useUndoHandler` where the action lives. Redo calls the action's code path. If that path is asynchronous (say, it opens a confirm dialog first), it must record outside the redo, so `redoAtom` needs to learn about pending redos first.
