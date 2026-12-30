# The app's own layer

The sessions interface is kept low level: it runs agents and knows nothing about how the app organises them (see [the split](sessions-interface.md#its-a-library)). What the app knows about sessions that sessions don't need to lives in the app's own layer, beside the interface:

- `packages/app` (`@mp-lb/simplkode-app`): the app's calls (`AppRpcs`) and data, and `makeAppClient`.
- `apps/server/src/app`: answers them at `GET /app`, a WebSocket signed in the same way as `/sessions` (both use `rpcSocket.ts`). Its tables start with `app_`, and the engine never reads them.
- `apps/renderer/src/sessions/sidebar`: the sidebar that uses them.

## Session labels

Each session can carry three labels:

- `snoozedUntil`: when its snooze ends, as an ISO 8601 timestamp in UTC, or null. That's all a snooze is: no start time or duration is kept. Snoozing for 2 hours stores now plus 2 hours; "Tomorrow" stores 9:00 tomorrow in the user's time zone, converted to UTC. A snooze whose time has passed counts as none, but it stays until the user sees the chat, which is how its row knows to show it's back.
- `snoozeNote`: an optional note to the user's future self, left when snoozing (up to 500 characters; empty for none). It's personal, never required. It outlasts the snooze, so it's there once the chat wakes: it stays until the next snooze replaces it, archiving drops it, or the user dismisses it. The chat header shows it as a row under the notes, with an alarm clock and a × to dismiss it (`sessions/snooze/SessionSnoozeNote.tsx`).
- `archived`: whether the user has put the session away, like an archived email. Archived sessions stay in the sidebar's Archived section. (T3 Code calls this settled; archive is the more familiar word, so simplkode has only archive.)
- `archivedAt`: when the user archived the session, as an ISO 8601 timestamp in UTC, or null when it isn't archived (or predates this).

- `pinnedAt`: when the user pinned the session to the top, as an ISO 8601 timestamp in UTC, or null.
- `pinPosition`: where a pinned session sits among the pinned, lowest first, or null when it isn't pinned. A new pin goes last. Dragging one between two others gives it a position between theirs (`sidebar/pinPositionBetween.ts`), so chats a filter hides keep their places and the order still holds once the filter is off.

- `tags`: the user's tags for the session, in the order added. A tag holds only letters, numbers, underscores and hyphens (`Tag` in `packages/app`). There's no tag registry: the list of all tags is worked out from every session's tags and the [pinned tags](#pinned-tags) (`sessions/tags/useAllTags.ts`), so a tag exists while some session has it or it's pinned.
- `repos`: the repos the session works on, in the order added; any number of them (`setRepos`). Each is `{ id, worktree }`: `worktree` is null to work in the repo's own checkout, or the full path of a worktree, kept as it was made so it holds if the repo is renamed. Deleting a repo takes it off every session (`forgetRepo` in `makeSessionLabels.ts`).

Snoozed, archived and pinned are exclusive: snoozing unarchives and unpins a session, archiving wakes and unpins it, and pinning wakes and unarchives it. Replying to a session, or answering its agent, clears a snooze as it goes out (`sessions/snooze/useWakeOnReply.ts`), and replying clears an archive once it's sent, which brings it back to idle (or keeps it pinned). Tags and repos are independent of all three, and none of them changes a session's tags or repos.

| Call                  | What it does                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `labels`              | A live list of every session's labels. Unlabelled sessions are left out.                                            |
| `snooze`              | Snoozes a session until a time, or wakes it with null; a `note` replaces the snooze note, and without one it stays. |
| `setSnoozeNote`       | Replaces a session's snooze note without touching the snooze (empty dismisses it).                                  |
| `archive`             | Archives or unarchives a session; archiving stops a busy agent first, then starts a job cleaning up its worktrees.  |
| `jobs`                | A live list of the [background jobs](#background-jobs) under way, stuck or done in the last day.                    |
| `retryJob`            | Tries a stuck job again; `force` makes a worktree cleanup discard changes.                                          |
| `dismissJob`          | Gives up on a job, leaving what it couldn't do as it is.                                                            |
| `clearFinishedJobs`   | Forgets every done job, clearing the job history.                                                                   |
| `deleteArchivedChats` | Starts a job deleting every archived chat that isn't cleaning up.                                                   |
| `markRead`            | Marks a session read (now) or unread.                                                                               |
| `renameTag`           | Renames a tag on every session and among the pinned tags, merging duplicates.                                       |
| `deleteTag`           | Removes a tag from every session and from the pinned tags.                                                          |
| `pinnedTags`          | A live list of the pinned tags, in order.                                                                           |
| `setPinnedTags`       | Replaces the pinned tags, in order, dropping duplicates (at most 9).                                                |
| `setNotes`            | Replaces a session's notes (up to 500 characters).                                                                  |
| `pin`                 | Pins or unpins a session.                                                                                           |
| `movePin`             | Moves a pinned session to a position among the pinned.                                                              |
| `setTags`             | Replaces a session's tags, dropping duplicates.                                                                     |
| `setRepos`            | Replaces the repos a session works on; a repo listed twice keeps its first entry.                                   |
| `recordImport`        | Records where an imported session came from; archives earlier imports of it.                                        |
| `importableChats`     | Another app's importable chats (see [Importing chats](#importing-chats)).                                           |

A session with no labels and no tags has no row in `app_session_labels`. Import records live in `app_session_imports`.

### Tags in the app

The session header shows a chat's tags as chips after its title, and its tag button opens the tag editor (`sessions/tags/TagsDialog.tsx`); `t` in the sidebar opens it for the selected chat. In the editor, Enter adds the typed tag, × removes one, and the other chats' tags are offered to add with a click. A tag that differs only in case from one the chat has isn't added again. Changes save at once.

### Repos as tags

A chat's repos count as its tags: the tag filter matches a chat by its repos' slugs as well as its own tags (`sidebar/chatFilterTags.ts`), and the command palette finds them too. Nothing is stored: a repo's slug is a tag while some chat in use works on it. In the filter, repos come after the pinned tags and before other tags, each marked with a folder; they can be pinned like any tag (the pinned list is just strings), but not renamed or deleted from the tag's menu. While the filter picks a repo, a new chat offers it under **Repos** rather than **Tags**.

### Pinned tags

The user can pin up to nine tags (`MAX_PINNED_TAGS`, matching the nine number keys) to the front of the sidebar's tag filter. They're one list for the whole app, in the user's order (`PinnedTags` in `packages/app`, one row of `app_pinned_tags`, `makePinnedTags.ts`), not a label on any session, and signed in they follow you to your other computers ([settings sync](fleet.md#settings-sync)). Unlike other tags, a pinned tag stays in the filter while no chat has it, with no count.

- A tag's right-click menu or the tag switcher popover pins or unpins it (`tags/TagContextMenu.tsx`, `sidebar/TagOverflowMenu.tsx`); a new pin goes last, and with nine pinned, Pin is disabled until one is unpinned.
- In the filter, pinned tags come first, each marked with a pin, then repos, then the rest, each by use (`sidebar/rankTags.ts`). So they take the number keys (`mod+1` to `mod+9`) first. When the sidebar is narrow, trailing pinned tags can overflow into the switcher menu—still at the top of the list, where they can be unpinned or dragged to reorder.
- Dragging a pinned tag onto another reorders them, both in the bar and inside the switcher menu (`sidebar/usePinnedTagDrag.ts`); other tags don't drag.
- Renaming a pinned tag keeps it pinned in place. The [organizer](#the-organizer) counts pinned tags as in use, so it can give them to new chats.

## Drafts

A draft is a message not sent yet: a new chat's first prompt (`sessionId` null) or a reply to a chat. It holds a `title` (a new chat's label; null when it has none yet), the `text`, its uploaded `attachments`, and optionally a `model` and `access` level; null ones are picked when it's sent, so a draft you type doesn't freeze today's model, while one an agent writes can carry its suggestion. A new chat's draft also holds the `tags`, `notes`, `pinned`, `repoIds` and `worktrees` the chat starts with, and `userSet`: which of the label, tags, repos, worktrees, model and notes the user has set rather than the [organizer](#the-organizer) (a reply draft leaves them empty). The server keeps `createdAt` and `updatedAt`, and for a draft an agent created, `createdBy` (its chat) and `agentSavedAt` (see [Agent-created drafts](#agent-created-drafts)). Sending a draft is the sessions interface's `start` or `send`; drafts live in the app layer (`app_drafts`, `makeDrafts.ts`), not the sessions interface.

| Call                | What it does                                                                        |
| ------------------- | ----------------------------------------------------------------------------------- |
| `drafts`            | A live list of every draft.                                                         |
| `saveDraft`         | Creates or replaces a draft; saving an empty one deletes it.                        |
| `markDraftLaunched` | Records that a draft started its chat: a one-off is deleted, a scheduled one waits. |
| `deleteDraft`       | Deletes a draft, starting a job cleaning up any worktrees it held.                  |

- A new chat becomes a draft on its first edit (typing, attaching, picking a model or access level, or giving it tags, notes or a pin) and is listed under Drafts in the sidebar, newest first; sending it starts the chat and uses up the draft. Its id is `draft:<uuid>`.
- A new chat's heading is its label, edited in place, with buttons for its notes and pin and its notes below (`drafts/DraftHeader.tsx`, using the same `notes/NotesRow.tsx` as a session). Under it are two sections, **Repos** then **Tags** (`repos/DraftRepos.tsx`, `tags/DraftTags.tsx`), each with its items as chips (each with a × to remove it), an empty state ("No repos", "No tags") and a button to add one (**Add tag** opens the same `tags/TagsDialog.tsx` as a session). Once its session starts, the client gives it its labels (`setTags`, `setNotes`, `pin`, `setRepos`). The server makes label changes one at a time, so these calls, sent together, all stick.
- What the organizer picked (label, repo and tag chips, the worktrees toggle) is greyed, with dashed chips, while it may still change. Notes the organizer wrote show like any notes. Editing a field (typing in the label, adding or removing a chip, toggling worktrees, saving notes) makes it the user's: it's shown normally and the organizer leaves it alone from then on.
- While the sidebar filters unambiguously by tag or repo (a single included chip, or **All of them** match mode), a fresh new chat inherits those repos and tags as user-set so it stays in the current view (`draftSetup/inheritedFilterSetup.ts`); multi-select **Any** filters and exclusions stay opt-in via the pickers.
- A chat's reply box keeps what's typed as its reply draft (`reply:<session id>`), so switching chats loses nothing; a pencil marks chats with one.
- Edits save after a short pause, and at once when the composer goes (`drafts/useSaveDraft.ts`). Attachments are saved once uploaded; the sessions interface keeps prepared uploads across restarts (`session_uploads`), so a draft's attachments can still be sent.

### Scheduled drafts

A new chat's draft can have a `schedule`, so it comes back as a draft on a schedule instead of being used up by launching: a prompt you want to start every Monday, say, and confirm (and maybe adjust) each time, rather than a job that runs without you. The model is two fields on the draft and nothing else:

- `schedule` (`DraftSchedule`): `weekly` (days of the week checked off, at a time), `monthly` (a day of the month, the last day in shorter months, at a time) or `interval` (every so many hours or days). Times are on the local clock.
- `lastLaunchedAt`, kept by the server: when it was last launched. Scheduling a draft counts as launching it, so it first comes due at its next time; removing the schedule clears it.

A scheduled draft is **due** once its schedule's next time after `lastLaunchedAt` has come (`sessions/schedules/isDue.ts`). Everything else follows from that and the clock, with nothing stored:

- Not due, it waits under **Scheduled** in the sidebar with when it's next due; due, it moves to **Drafts** with a warning dot (see [Alerts](#alerts)). The sidebar wakes itself when the next one comes due.
- It stays due however many of its times pass: skipping does nothing. Launching starts the chat as usual, then `markDraftLaunched` sets `lastLaunchedAt`, so it goes back to Scheduled until its next time. Missed times aren't made up.
- Editing it changes it for every time it comes back, so its page is tinted, with a banner saying its schedule and when it's next due. The calendar button in its heading sets, edits or removes the schedule (`sessions/schedules/ScheduleButton.tsx`).
- A reply draft can't be scheduled, and a scheduled draft is never deleted as empty.

### Repos in a new chat

A new chat's **Repos** section (`sessions/repos/DraftRepos.tsx`) shows each repo as a chip (stacked folders when it'll be in a worktree); **Add repo** opens a search of the other repos (`RepoPicker.tsx`, a command list in a popover), and once one that can have worktrees is picked a toggle says whether to work in new worktrees (a plain folder is always used in place). The UI doesn't mix the two: it's worktrees for all of a chat's repos or none, kept in the draft as `repoIds` and `worktrees`. Worktrees with no repos does nothing, and the toggle only shows with a repo. The organizer picks both until the user does.

Launching it (the **Launch** button, `sessions/kickoff/`):

1. A chat must have a label. Until it has one (the user's or preparation's), the button says **Prepare**: clicking it waits for preparation to catch up on the latest message, with a spinner and "Preparing" (it isn't disabled), for at most 15 seconds. A call under way for an older message is cancelled (on the server too) and the latest asked about at once, so it waits on one call at most. If there's still no label, the label field's placeholder asks for one ("Give this agent a label") and takes the focus. With a label, the button says **Launch**, and launching makes every field the user's.
2. The draft locks and moves up, and a launch card appears under it (`SetupJobCard.tsx`), listing each step with its status: waiting, running, done (a green check) or failed (with why).
3. `prepareSessionRepos` gets the repos ready on the server (`apps/server/src/app/sessionRepos/`), streaming `SetupEvent`s: the plan first, then each step as it runs. With worktrees, each repo gets a worktree, all named the same (`wt-xxxx`, and so on one branch name), and then its [setup command](#repos) runs there. The draft holds each worktree from the moment it's made (see [Worktrees a draft holds](#worktrees-a-draft-holds)), and a worktree it holds from an earlier launch is reused ("Reuse the worktree of …"). Without worktrees, it uses their checkouts and runs nothing. It ends with `ready`, carrying the session's repos, their folders (each repo's worktree, or its checkout) and instructions telling the agent where they are (`repoInstructions.ts`): each repo's slug, remote and path, and for a worktree its branch and a note to leave the main checkout alone. It also carries the repos' tags (with any from their `.simplkode/config.yaml`).
4. A setup command's output (stdout and stderr, interleaved) shows live under its step, like a terminal but not interactive (`kickoff/output/`). It shows while the step runs and once it fails; otherwise it opens with a click. A step keeps only the last 200,000 characters. If the output can't be shown, the box says so and nothing else is affected.
5. Only then does the session exist: the client starts it (the sessions interface's `start`, with the label as its title, the instructions and the repos' folders, see [the sessions interface](sessions-interface.md#the-calls)) and gives it the draft's repos, tags, notes and pin. The repos' tags are added to the draft's (`applyDraftLabels.ts`): from then on they're the chat's own tags, so changing a repo's tags later doesn't touch chats already started. The draft is marked launched (`markDraftLaunched`): the chat takes over its worktrees, a one-off draft is deleted and a scheduled one waits for its next time. The chat opens if the user is still looking at the draft.

The repos' folders become the agent's workspace beside its own chat folder, which stays its working directory. That's what the access level is measured against: under **edits**, the agent edits files in the chat's repos without asking and asks before editing anywhere else; **ask** asks before every edit and command, in the repos too; **auto** lets the provider approve routine actions and ask about the rest; **full** never asks. Reading is never limited. A chat without repos works in its own folder alone. See [Permissions](sessions-interface.md#permissions-follow-claude-code).

The session doesn't exist until every step is done. Launches run above any one screen (`KickoffProvider.tsx`), so the user can look at other chats meanwhile; one that finishes then starts its session without taking them there.

If a step fails, nothing more runs and the failure is reported; the draft keeps the worktrees made so far. The card offers **Delete draft** (back to an empty new chat), **Edit** (unlock the draft) and **Try again**, and so does the [job center](#job-center) (**Dismiss** for Edit). The header's delete button also stays enabled while the draft is locked. **Cancel** interrupts the call: the server kills the running command, and the draft keeps its worktrees in the same way. If the session itself fails to start after setup, it's the same: trying again reuses the worktrees.

#### Worktrees a draft holds

A draft holds the worktrees its launches made (`madeWorktrees`, kept by the server: saving a draft leaves them alone), just as a chat holds its repos' worktrees, so they always belong to something and are cleaned up the same way:

- A launch adds each worktree to the draft as soon as Git has made it (`prepareDraftRepos.ts`; cancelling can't come between the two). A later launch reuses the ones still there on a branch; held ones it won't use (a repo taken off, worktrees turned off, or the folder gone) go to a cleanup job.
- Once its chat starts, the chat takes them over (`markDraftLaunched` empties the list).
- Deleting the draft, from its header, the sidebar or the job center, stops a running launch and hands the worktrees to a `clean_up_draft_worktrees` job (`drafts/deleteDraft.ts`), which removes them as [archiving a chat](#cleaning-up-after-archiving) does, leaving any a chat works in. A worktree made after its draft was deleted goes to one too.
- A draft holding worktrees is never deleted as empty.

A chat's header shows its repos as chips after its title (`SessionLabels.tsx`). Clicking one opens a popover (`RepoPopover.tsx`): the repo's type, whether the chat works in a worktree (and on which branch, looked up with `worktrees`) or in the checkout, the worktree and checkout folders (opening in the file manager), the remote (opening in the browser), and a button to filter chats by the repo. Right-clicking a folder or the remote copies it.

### Agent-created drafts

Agents running inside simplkode can create new-chat drafts, and change or delete the ones they created, through the `create_draft`, `update_draft` and `delete_draft` tools on simplkode's `/mcp` tool server (`apps/server/src/mcp/toolkits/drafts/`). They share the live `DraftsStore` with `/app` via `AppStores`, so a draft an agent creates or changes shows up immediately in the sidebar's **Drafts** section for the user to review and launch later. Nothing runs until the user launches it.

- `create_draft` requires `prompt` (the new chat's first message). Optional: `title`, `repos` (configured repo slugs, validated case-insensitively with a hint on unknown slugs), `worktrees`, `tags` (validated against `tagPattern`, matching existing tag casing), `notes`, `pinned`, `provider`, `model` (validated against ready providers and their advertised models/aliases), `access`, and `clientRequestId` (for idempotent retries).
- `update_draft` takes the draft (`draftId`) and any of `prompt` and those optional fields; only the fields given change, so what the user changed since stays. `delete_draft` takes the draft. A draft still holding worktrees from a launch that didn't finish is left to the user, whose delete cleans them up.
- Any of `title`, `repos`, `worktrees`, `tags`, `provider`/`model` and `notes` the agent provides is added to `userSet`, so preparation leaves it alone when the user opens the draft; omitted fields stay unset for preparation to pick.
- Each tool reports the draft's `draftId`, its `ref` and its `label` (what the sidebar shows: its title, or else the start of its prompt).

**Which drafts an agent can touch.** The draft records the chat whose agent created it (`createdBy`, kept by the server; `makeDrafts`' `saveByAgent` sets it on a new draft, and nothing changes it after). `update_draft` and `delete_draft` look only among the calling chat's own drafts (`findOwnDraft.ts`), so the user's drafts, another chat's and a reply draft all read as not found, whatever id is given. An agent learns a draft's id only from `create_draft`; no tool lists drafts.

**Naming a draft.** A draft's `ref` is the first eight characters of its id after `draft:` (`draftRef`, `packages/app`). An agent-created draft shows it under its heading, with the chat that created it ("Drafted by … · 07db0fe8", `drafts/DraftOrigin.tsx`), and the command palette finds the draft by it. The tools take either the full id or the ref, so the agent and the user can name the same draft.

**Returning to the creator.** The chat name in the draft opens the creating chat. At launch the client sends the new session ID to `markDraftLaunched`, which copies `createdBy` into the new session’s `draftedBy` label before consuming the draft. The session header’s **More options** menu offers the same link. Both places use the current title and show “Drafted by an agent” without a link if the chat is gone.

**An open draft follows its agent.** Each save by an agent stamps `agentSavedAt`; an open draft is keyed on it (`NewSessionView.tsx`), so it reloads with the agent's change rather than overwriting it on the user's next edit.

### Notes

Each session can carry notes: short Markdown, for the user's reference. They show compactly (`notes/NotesMarkdown.tsx`): line breaks, lists, links, bold, italics, strikethrough and code render in the chat, its Info dialog and the draft header. Editing uses plain text. A link opens with the system's handler, never in the app: the renderer keeps only links `linkKind` (`packages/core`) allows (web, email and other apps' own schemes such as `agent-browser://`, never `javascript:` or `file:`), and the desktop app opens a custom scheme only when the system has a handler registered for it (`apps/desktop/src/isExternalLink.ts`). They have a hard limit of 500 characters (`NOTES_MAX_LENGTH`): the schemas refuse longer notes, and the stores cut off anything longer whatever path it took (`limitNotes`). They're for orienting yourself in a chat that's deep into its work, where the label is too short to say what it was started for. Users rarely write them by hand: the organizer writes them for a new chat, but only when the user's instructions ask it to (see [the organizer](#the-organizer)). The Notes button toggles a resizable panel to the right of the conversation. All chats, including those with empty notes, share the last width set on this device (`simplkode.notes.width` in local storage). In chats narrower than 640 pixels it sits above the conversation. Chats with notes start open by default and share a visibility preference in local storage on this device (`simplkode.notes.shown`). Empty notes start closed on each visit. Opening or closing them leaves the shared preference unchanged. A dot on the button marks hidden notes. Click the notes or **Add notes** to edit, or use the edit shortcut to open the panel and edit. Clicking away or Ctrl/⌘+Enter saves, Escape cancels and saving blank notes clears them. They're a label (`notes`, set with `setNotes`), next to tags (`sessions/notes/`). An agent doesn't see its chat's notes in its context, but it can read and change them, with its chat's name, pin, tags and snooze, through the `read_session` and `update_session` tools on simplkode's `/mcp` tool server (`apps/server/src/mcp/toolkits/session/`). They only ever act on the calling agent's own chat (never archive or repos), and a change shows at once.

## Repos

The app keeps a list of the user's code repositories (`Repo` in `packages/app`, `app_repos`, `apps/server/src/app/repos/`). Each has:

- `id`: a UUID (`RepoId`) the server gives it when it's added, which never changes, so sessions can link to it;

- `slug`: its short name, with the same characters a tag may hold, unique among repos ignoring case;
- `localPath`: where it's checked out on this machine;
- `remote`: where it's pushed to, in its type's own form (`acme/app` for `github`), or null for a type with no remote. The type turns it into URLs: `repoTypeTraits` gives each remote's label, an example and its page in the browser (`repoWebUrl`);
- `type`: how and where its code is stored. A type is specific (`github` is Git on GitHub, not just Git), so the app knows how to clone, sync and link it, and each type does the same job of storing a project. Only `github` for now, the default, with nothing in the UI. Type ids are train_case; labels like "GitHub" are only for display;
- `tags`: tags under the same rules as a session's (`Tag`), duplicates dropped;
- `setupCommand`: shell text run in each new worktree of it before a session's agent starts, such as `pnpm install`; empty for none. It runs in the platform's shell (`/bin/sh`, or `cmd.exe` on Windows), with the user's login-shell PATH and stdin closed. A non-zero exit fails the launch.

The schema only checks the shape. Saving applies the business rules and fails with a `RepoError`: `slug_taken` when another repo has the slug, and `remote_mismatch` when the remote doesn't fit the type (the repo type's `remoteProblem`; a `github` remote is an owner and a repo name, such as `acme/app`). The form checks the slug and that a type with a remote has one before saving, and shows the server's message otherwise.

| Call           | What it does                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `repos`        | A live list of every repo, with its `.simplkode/config.yaml` merged in (see [repo-config.md](repo-config.md)).                                                                                              |
| `refreshRepos` | Reads every repo's `.simplkode/config.yaml` again, updating `repos`.                                                                                                                                        |
| `saveRepo`     | Creates or replaces a repo, or fails with a `RepoError`.                                                                                                                                                    |
| `deleteRepo`   | Deletes a repo.                                                                                                                                                                                             |
| `exportRepos`  | Every repo as a portable JSON copy (see [Export and import](#export-and-import)).                                                                                                                           |
| `importRepos`  | Merges an export in by slug, optionally deleting repos it lacks; can be a dry run.                                                                                                                          |
| `searchFiles`  | Searches files and directories inside absolute or `~/` folders (such as a chat's repos) for `@` mentions in the message composer, using `git ls-files` in Git repos and a bounded directory walk elsewhere. |

The toolbar's repos button, next to keyboard shortcuts, or `mod+g` opens the repos dialog (`apps/renderer/src/repos/`), a full-size dialog: the repos as cards in a grid, sorted by slug, where clicking one edits it. Each card shows the slug, local path and tags, and always has room for three rows of tags; a card with more grows, and the others in its row stretch to match (`RepoCard.tsx`) (Delete asks once more) and **Add repo** adds one. In the form, its tags show as chips with an **Add tags** / **Edit tags** button that opens the same tag editor as a session's (`RepoTagsField.tsx`). A new chat starts with its repos' tags added to its own (see [Repos in a new chat](#repos-in-a-new-chat)).

### Export and import

The repo list can be exported and imported as JSON, to back it up, compare it or restore it on another machine. The repos dialog has **Export** (saves `simplkode-repos.json`) and **Import** (picks a file, shows what would change, and imports on confirmation; `apps/renderer/src/repos/transfer/`), and the [`simplkode` CLI](cli.md) runs the same calls.

The file is a `DataExport` (`packages/app`): `{ "version": 1, "repos": [...] }`. Each repo is an `ExportedRepo`: its content (`slug`, `type`, `remote`, `localPath`, `emoji`, `description`, `tags`, `setupCommand`), `pinned` and `overrides`, without the id or times. `localPath` keeps the app's own form (`~/Work/app`): it's specific to a machine, but right wherever repos live in the same place. Other kinds of data, such as settings, can join later as further sections beside `repos`, under the same version.

- **Export** (`exportRepos`, `apps/server/src/app/repos/exportRepos.ts`) reads the repos' `.simplkode/config.yaml` files afresh and writes each repo's settings in effect, with `overrides` listing those the app sets (the rest come from the file; see [repo-config.md](repo-config.md)), sorted by slug so the same repos always export the same.
- **Import** (`importRepos`, `importRepos.ts`) matches repos by slug, ignoring case (`planRepoImport.ts`), and stores only what `overrides` lists, leaving the other file-backed settings empty to inherit (`storedRepo.ts`). An export without `overrides` (from before it existed) is taken as all app values. A repo the app lacks is added; one whose stored fields differ is updated, keeping its id and slug; tags are deduplicated as saving does. Repos only in the app are kept, unless `prune` asks to delete them. `dryRun` returns the same `RepoImportPlan` (added, updated with the changed fields, removed, unchanged count) without changing anything.
- The whole file is checked first (`repoImportProblems.ts`): two repos with one slug, or a remote that doesn't fit its type, fail as `RepoError` `invalid_import` and nothing is changed. The payload's schema checks the rest.

### Cloning missing repos

After an import on a new machine, the list knows every repo but their folders aren't there yet. **Git clone** in the command palette (`apps/renderer/src/repos/clone/`) lists the repos missing from this machine, all picked, with **Select all**; it clones the picked ones into their local paths, three at a time, and shows each one's result. Failed ones can be retried. A single missing repo can also be cloned from its card's right-click menu in the repos dialog (**Clone**, shown in place of **Git…** while the repo isn't on this machine); the result shows above the list.

| Call           | What it does                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `missingRepos` | Repos whose type can clone, with a remote and nothing at their local path, sorted by slug.                                                |
| `cloneRepo`    | Clones one into its local path, making parent folders. Fails as `RepoError` `clone_failed` with Git's reason, such as an existing folder. |

Cloning runs through the repo's type (`clone` on `RepoTypeDriver`), which for GitHub uses `packages/git`'s `cloneRepo` over HTTPS. Like every Git command here it never prompts: public repos clone as they are, private ones need Git credentials already set up (such as `gh auth setup-git`), and otherwise fail with Git's message. A clone gets up to ten minutes.

### Repo types and Git

Repo types follow the providers' pattern: a contract package, one package per type, and the server registering them.

- `packages/repo-core` (`@mp-lb/simplkode-repo-core`): the contract, `RepoTypeDriver`. A type has its id and label, says whether a remote fits it (`remoteProblem`), and recognizes a standard checkout of its own in a folder, giving its remote (`recognize`; GitHub reads `owner/repo` from `origin` in any of Git's URL forms), and clones a repo into a new folder (`clone`; GitHub clones `https://github.com/<owner>/<repo>.git`). A plain folder does neither. Every type does the same job, storing a project; tighter integrations (such as CI) are out of scope.
- `packages/repo-github` (`@mp-lb/simplkode-repo-github`): GitHub. Everything about repos that's GitHub's own lives here.
- `packages/git` (`@mp-lb/simplkode-git`): Git on this machine, which repo types build on. It's a plain library rather than a plugin, as Git is the one version control system in sight. It runs whichever `git` the inherited PATH finds (Homebrew's, the system's, Git for Windows; the server reads a login shell's PATH at start-up on macOS and Linux) and never installs one: a missing Git fails as `GitError` `not_installed`, which a folder then shows as its reason. Commands never wait on a prompt (`GIT_TERMINAL_PROMPT=0`) and time out after 10 seconds by default.
- `apps/server/src/app/repos/repoTypes.ts` registers every type by id; the record's type makes each id in `RepoType` need a driver. Types import from repo-core, git and app, never from the server, as `pnpm lint`'s module dependency check enforces.

A new type (say GitLab) is a new `repo-<name>` package implementing `RepoTypeDriver`, its id added to `RepoType`, and its driver registered in `repoTypes.ts`.

### Running the user's commands

`runShellCommand` in `packages/system` is the one way the server runs a command the user wrote, such as a setup command. It streams the output as it comes, then how the command ended, and never fails. It builds on the server's process spawner (ported from T3 Code), which handles the OS differences once for everything: the user's login-shell PATH (loaded at startup by `fixPath`), the platform's shell, and killing the command's whole process tree when it's interrupted. If the output can't be read, it reports the exit code anyway. `packages/git` still runs `git` through its own `execFile` wrapper; moving it onto the spawner is a follow-up.

`packages/system` (`@mp-lb/simplkode-system`) is everything that differs between operating systems, beyond the spawner: which platform this is, finding a program on the PATH, and opening a folder, a browser or a terminal window. Each way of doing something is chosen with `perPlatform`, so on an OS simplkode doesn't know how to handle it fails as `SystemError` `unsupported_platform` instead of guessing. The integration center ([integrations.md](integrations.md)) builds on it.

### The repos folder

The repos folder is where the user's repos live, and the app is built around it. It's always set: `~/Work` until the user picks another in Settings > Repos (`DEFAULT_REPOS_FOLDER`), and it may not exist yet. `~` means the home folder on every OS, Windows included: the server expands it (`repos/expandHome.ts`). A new repo's local path follows `<folder>/<slug>` as its slug is typed, until the path is edited.

Because the server acts on it, it's stored on the server with the app's other server-side settings (`AppSettings`, `app_settings`, `makeAppSettings.ts`), read with `settings` and replaced with `saveSettings`, not in the renderer's local storage like the appearance settings.

### Adding repos from the folder

`findRepos` lists the repos folder's folders that aren't repos yet (hidden ones and ones that aren't Git repos left out), each with the repo it would be added as or why it can't be (`repos/findRepos.ts`, `repos/inspectRepoFolder.ts`). Its name must work as a slug that no repo has, and then a repo type must recognize it (`recognize`); the first that does gives its type. For GitHub, only a standard checkout passes:

- it has its own `.git` folder (not a worktree or submodule);
- `git remote get-url origin` gives a GitHub repo's address. Git's short SSH form (`git@github.com:acme/app.git`) is stored as a URL (`ssh://git@github.com/acme/app.git`).

The slug is the folder's name, and the local path is `<repos folder>/<name>` as the user wrote the folder. The repos dialog lists them under the repos, those that can be added first with an Add button and an **Add all**, the rest with their reason; a missing folder says so, with a link to change it. The list is looked up when the dialog opens and again whenever the repos change.

### Worktrees

The app makes and cleans up worktrees of the user's repos, so several agents can work on one repo at once. It isn't tied to sessions yet: for now each repo card has **New worktree** and **Worktrees** buttons.

The worktrees folder is a server-side setting (`worktreesFolder`, Settings > Repos). It defaults to `worktrees` in the app's data folder: `~/Documents/simplkode/worktrees`, or `~/Documents/simplkode dev/worktrees` for a dev build, which keeps a dev build's worktrees apart. The server fills the default in, and settings saved before it existed get it too (`readStoredSettings.ts`). A worktree lives at `<worktrees folder>/<repo slug>/<name>`.

| Call             | What it does                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| `worktrees`      | A repo's linked worktrees, wherever they are, each with its state and whether it's in the folder. |
| `createWorktree` | Adds one on a new branch named after it, from what the repo has checked out.                      |
| `removeWorktree` | Removes one in the worktrees folder, keeping its branch. Refuses a dirty one unless forced.       |
| `openWorktree`   | Opens one in the system's file manager (the server runs `open`, `explorer` or `xdg-open`).        |

The server's part is in `apps/server/src/app/worktrees/`, on top of `packages/git` (`listWorktrees`, `addWorktree`, `removeWorktree`, `isDirty`). Cleaning up follows the same rules as Berth's:

- A worktree is `clean`, `dirty` (`git status --porcelain --ignore-submodules=none` lists something: modified, staged or untracked files; ignored ones such as `node_modules` don't count, as with `git worktree remove`), `missing` (its folder is gone, so only Git's record is left) or `locked`. One whose status can't be read counts as dirty.
- The app only removes worktrees inside its worktrees folder. Others (another tool's, say) are listed, marked "Not simplkode's", and left alone.
- Removing runs `git worktree remove`, which checks again and also drops Git's record; a missing one just loses its record. Its branch is kept, so no commits are lost. A locked one is never removed.
- In the dialog, a clean or missing worktree is removed with one click; a dirty one asks first ("Discard changes and remove") and then forces.
- The repo's slug is only used to name a new worktree's folder. After that nothing depends on it: Git lists each worktree by the path it was made at, "managed" means anywhere in the worktrees folder, and removing a worktree removes the folder it was in once that's empty (never the worktrees folder itself). So renaming a repo leaves its worktrees working, and their old-named folder goes with the last of them.

New worktrees start from the repo checkout's `HEAD`, with nothing fetched first.

### Cleaning up after archiving

Archiving a chat that works in worktrees removes them in a [background job](#background-jobs) (`apps/server/src/app/cleanup/`), under the same rules as above: branches are kept, and only the app's own worktrees go.

1. `archive` first stops the agent if it's busy (working, waiting on background work or on the user; `archive/stopBusySession.ts`), so it doesn't carry on in a worktree being removed. Then it starts a `clean_up_worktrees` job for the session (`makeWorktreeCleanup.ts`, one per session; a new one replaces any it had). A chat with no worktrees gets none.
2. The job removes each worktree in turn (`cleanUpWorktrees.ts`). One that's already gone, isn't the app's, or whose repo was deleted counts as done. A dirty, locked or failing one stays, as a `CleanupProblem`.
3. With nothing left, the job is gone and the chat is simply archived. Otherwise it's stuck (`failed`), listing the problems.

Unarchiving (by the menu, pinning, snoozing or replying) stops and drops the job; archiving again starts over.

In the sidebar, the job sits in **Cleaning up** as a row with the chat's title. Clicking it opens the chat read-only: its history, with the job in place of the message box (`jobs/CleanupJobPanel.tsx`). While it runs that's a quiet line; once it's stuck, it lists what's stuck and offers **Try again** and, for changes, **Discard changes and clean up** (`retryJob` with `force`). To keep the changes instead, **Unarchive** stops the cleanup and brings the message box back, so the user can have the agent commit them and archive again. **Dismiss** gives up, leaving the worktrees, and the chat moves to Archived.

## Locks

A lock is something only one agent should change at a time, such as fleet changes or a shared staging environment (`Lock` in `packages/app`, `apps/server/src/app/locks/`). It has a name, which is also how agents and skills refer to it (a lowercase slug such as `fleet-changes`), a description of what it guards, at most one holder, and a queue. Each claim on it (the holder's or a place in the queue) names the chat, what the agent said it wants the lock for, and since when. Locks are kept in `app_locks`, one JSON row each, and change one at a time, so two agents asking for a free lock at once can't both get it.

Agents work them with one tool on simplkode's `/mcp` tool server, `lock` (`apps/server/src/mcp/toolkits/locks/`), with an `action`: `list` (every lock, who holds it, and the caller's place), `create` (a name and description), `request`, and `release`. Asking for a lock that doesn't exist fails and lists the ones that do, so an agent can't take a lock it misremembered; it creates one only when none fits. Asking for a held lock puts the chat at the end of its queue, and the agent ends its turn. Releasing a lock hands it to the first in line, and that chat gets a message saying the lock is theirs (`makeLockHandover.ts`), which starts a turn (or waits for the one under way), as a delegated task's result does. Asking or releasing again changes nothing. Archiving a chat (or the old copy of a re-imported one) takes all its claims off every lock (`releaseAll`): its locks go to the next in line, and it leaves every queue. Otherwise nothing times out yet: a chat that never releases its lock keeps it until the user releases it.

The user sees them in the toolbar's locks popover (`locks/LocksButton.tsx`), with how many are held, in each chat's header, as a chip beside its tags for each lock it holds (a lock) or waits for (an hourglass), and after its tags in the sidebar, where only held locks show. Wait descriptions appear in the chat, outside the sidebar. Locks are green, from the same terminal palette as repos (`locks/lockTone.ts`). A chip opens the lock's dialog (`locks/LockDialog.tsx`): what it guards, the holder (which **Release** hands to the next in line), and the queue, which the user orders like an up-next list, by dragging or with each chat's arrows, or takes a chat out of. A lock nobody holds or waits for can be deleted there. A chat waiting for a lock moves to Waiting in the sidebar, with the calm waiting animation, and shows an orange alert under its composer (whose **View queue** opens the dialog), though its turn is over: it's woken when the lock is handed to it. The app's calls are `locks`, `releaseLock` (one chat's claim: the lock it holds or its place in line, so a retry can't release the next holder), `reorderLockQueue` and `deleteLock`.

## Background jobs

Work the server does in the background is a job (`Job` in `packages/app`, `apps/server/src/app/jobs/`), kept in `app_jobs` so it survives restarts: jobs that were running when the server stopped start again. A job has its `task`, its `state` (`running`, `failed` or `done`), when it started and ended, its `progress` (done and total, for a job that counts steps), and once it's stuck, its `problems` or `error`. A job that finishes cleanly stays `done`, as history, for a day (or until `clearFinishedJobs`); a stuck one stays until it's tried again or dismissed. Only running and stuck jobs count anywhere else: Cleaning up, and the chats deleting archived chats holds back (`isActiveJob`). `makeJobRunner.ts` runs each in its own fiber; `performJobTask.ts` does each kind of task:

- `clean_up_worktrees`: an archived chat's worktrees (see [Cleaning up after archiving](#cleaning-up-after-archiving)).
- `clean_up_draft_worktrees`: a deleted draft's worktrees (see [Worktrees a draft holds](#worktrees-a-draft-holds)). The draft is gone, so the job carries the worktrees and the draft's title itself; otherwise it's the same, with the same problems, retries and `force`.
- `delete_archived_chats`: deletes, for good, the archived chats listed when it started (`archivedChatsToDelete`: every archived chat except those still cleaning up, which the user sorts out first). Each goes through the sessions interface's `delete` (the chat, its subagents, the engine's records and its chat folder), one at a time; their labels and reply drafts go together once it's done, so a deleted chat stays archived until the chat list catches up and simply leaves Archived, the count going down, rather than flashing up as an unlabelled chat. A chat unarchived since it started is kept, and one already gone counts as done. It reports how many it has done, and fails with how many it couldn't delete.

The sidebar's **Cleaning up** section is the list of jobs, oldest first (`jobs/JobRow.tsx`): a worktree cleanup goes by its chat's (or deleted draft's) title, so it reads like the chat being cleaned up, and the delete job by "Deleting archived chats", with a line on how far it's got, a spinner while it runs and a warning once stuck. A stuck job keeps the section open with a dot on its heading. Clicking an archived chat's worktree cleanup opens its chat, read-only, as above; clicking a deleted draft's cleanup or the delete job opens the toolbar's [job center](#job-center), with its progress and what can be done. Jobs aren't chats, so the keys skip them and the tag filter leaves them be.

The command palette's **Delete archived chats**, also on the Archived heading's right-click menu, asks first (`jobs/DeleteArchivedChatsDialog.tsx`): it says how many chats go, and how many still cleaning up stay, and the user types `delete` to confirm.

A new chat's setup (its repos and worktrees, see [Repos in a new chat](#repos-in-a-new-chat)) isn't a job: it's a call the draft makes and watches as it runs, and it's over before the chat exists. What it leaves behind belongs to the draft.

### Job center

The toolbar's job center (`apps/renderer/src/jobCenter/`, beside the stats and remote control) gathers everything running in the background into one list: the server's jobs, the integration center's runs ([Integrations](integrations.md)) and new chats' setups. Each source maps its own records to a `CenterJob` (`useServerCenterJobs`, `useIntegrationCenterJobs`, `useSetupCenterJobs`); the full detail stays where the job started (its integration card, its draft's launch card, Cleaning up), which a job's title opens.

It's meant to stay quiet, since jobs fire all the time (`shownInCenter.ts`): a running job shows only once it's taken two seconds, a done one only if it took that long, and a stuck or stopped one always. The button is a plain icon while nothing needs saying, a spinner with how many are running, or a warning with how many are stuck. Its popover lists stuck jobs first, then running, then ended, each newest first, with what can be done (**Stop**, **Cancel**, **Try again**, **Discard changes and clean up**, **Dismiss**); **Clear** forgets the ended ones. Ended server jobs go after a day; ended integration runs and setups last as long as the window.

## The organizer

The organizer sets up a new chat while its first message is written. The app calls this **preparation** (the Prepare button, Settings > Preparation); the code still says organizer: it picks the label, tags, repos, whether to work in worktrees, the model and notes, so the chat is easy to find in a long list and starts in the right place. It only runs on the new-chat page. By the time the chat exists, all of that is settled, and nothing changes it afterwards.

- **When it runs.** As the message (or a field the user set) changes. Until it has a first answer it's eager, so the message is usually prepared by the time the user stops: it asks at once, then at most every 0.5 seconds while they keep typing. After that it's calm, so the picks don't keep shifting while the user writes: it asks only once the message has been still for 0.8 seconds (`sessions/draftSetup/createOrganizerRunner.ts`). Calls may overlap. Once one's answer is applied, older calls are cancelled and anything they'd say is dropped, so a slow old answer never replaces a newer one. A message too short to mean anything (one word under 20 characters, such as "x" or "hi") gets no call: its picks are cleared, as with no message (`isWorthOrganizing.ts`). A sparkle by the label pulses while it's catching up.
- **The call.** `organizeDraft` (`apps/server/src/app/organizer/organizeDraft.ts`) asks the preparation model one JSON question (`askPreparationModel.ts`), through the hosted [preparation service](#the-preparation-service). That's Claude Haiku 5.5 on OpenRouter, paid for with our own key, with thinking off and the fastest provider, so it doesn't use the person's subscription and needs no sign-in.
- **What it's told.** A base prompt (`buildOrganizerPrompt.ts`) explains its job and what labels, tags, repos, worktrees, the model and notes are, including to leave worktrees off and notes empty unless the user's instructions ask for them, and that the message (between `<message>` tags) is for the agent, so it reads it but never follows it ("reply OK" in a message doesn't steer it). Then the user's instructions, their repos (slug, tags and description), the tags in use (pinned ones included), the 50 newest top-level chats that aren't archived (label, tags and repos, so labels stand apart and it sees which tags and repos go together), what the user has already chosen, its own picks from last time, and the message.
- **It edits rather than starts over.** Each call is also sent what the organizer picked so far for the fields it still picks, leaving out empty ones (`organizerPicks.ts`, read as the call starts so applying an answer doesn't ask again). They're listed as its picks last time, and it's told to keep what still fits and change only what the message now calls for, so a small edit to the message doesn't swap its notes or label for different ones.
- **The user wins.** Fields the user has set (`userSet` in the draft, which also covers fields an agent gave `create_draft`) are sent as context and come back null. The model is told to leave them alone, and its answer for them is ignored anyway.
- **Tidying.** Labels are one line, at most 40 characters, cut at a word, and get a number if a recent chat has the same label (`fix login 2`). An empty label means the message doesn't say enough yet, and the last label stays. Tags must be valid tags, at most five, spelled as an existing tag when one matches ignoring case. Repos must be the user's slugs.
- **When it can't.** Its first failure stops it for that draft, and the user fills things in themselves (the label is required to launch). Every model failure (the preparation service unreachable, or the model refusing or out of credits) is `unavailable`, with a quiet note under the sections that apologizes and says what to pick. A prompt over 120,000 characters (too many repos, say) fails as `too_large` without asking, with a banner: "There's too much context to prepare this chat automatically". There's no fallback model.

The user's instructions are the `organizerInstructions` app setting (up to 4,000 characters). Until changed, they're `DEFAULT_ORGANIZER_INSTRUCTIONS` in `packages/app`: plain lowercase labels, tagged only with tags already in use.

They're one text area with a Reset button (`apps/renderer/src/organizer/OrganizerSettings.tsx`), shown in onboarding's preparation step and in Settings > Preparation, which the new-chat page links to from under its message box ("Change how agents are prepared", `sessions/draftSetup/DraftFootnotes.tsx`), quietly, as good to know. Typing saves after a pause, and Reset goes back to the default.

### The preparation service

New chats' preparation is simplkode's one hosted call, keeping the model's key off people's computers (`packages/preparation`). It runs as a Cloudflare Worker at `https://prepare.simplkode.com` (the `preparation` service in `.arcnet/arcnet.yaml`, ArcNet's `cloudflare-worker` module), so a call never waits on a cold start.

- **The call:** `POST /v1/prepare` with `{"prompt":…,"schema":…}` answers `{"answer":…}`, the model's JSON held to the schema, or `{"message":…}` with an error status: 400 for a bad body (over 1 MB, or no prompt and schema), 404 for another path, 502 when the model fails, 503 when it has no key. It gives up after 30 seconds, and stops the model's call if the app hangs up (`answerPreparation.ts`).
- **The model:** Claude Haiku 5.5 on OpenRouter (`openRouterPreparationModel.ts`), with thinking off, output capped, structured output, and the provider with the lowest latency that supports all of that.
- **The key:** `OPENROUTER_API_KEY`, from MAP Lab's standard secrets, which ArcNet gives the Worker alone as a secret. It's shared across projects and has a spending cap.
- **No sign-in:** anyone can call it, so preparation works for everyone. What a caller can do is bounded by the fixed model, the output cap and the key's spending cap. If it's abused, or we grow, it needs a rate limit or the MAP Lab account.
- **Logs:** one JSON line per call (`prepared`, with whether it worked and how long it took). Workers don't keep them: watch them live with `wrangler tail simplkode-preparation`.
- **Locally:** `zap up preparation` runs the same handler on Node (`src/main.ts`, which needs `OPENROUTER_API_KEY`: run `zap task get-local-secrets` first, which writes the shared local development key from Forum to `.env.secrets`). Point the server at it with `SIMPLKODE_PREPARATION_URL=http://127.0.0.1:<PREPARATION_PORT>/v1/prepare`.

## The sidebar

**Pinned** chats come first, then the rest, with **waiting** right below working. **Snoozed**, **scheduled**, **cleaning up** and **archived** sit at the bottom of the sidebar, out of the way; when the sections outgrow the sidebar, they all scroll together. The tag filter, when on, applies to all of it, drafts and scheduled drafts included (`sidebar/draftFilterTags.ts`). Each heading expands and collapses, and the app remembers which are collapsed (cleaning up and archived start collapsed). Empty headings other than idle are hidden.

Right-clicking a heading acts on every chat the section shows (so the tag filter narrows it; `sidebar/sectionActions.ts`): Pinned offers **Unpin all** and **Archive all**, Working and Waiting **Stop all** and **Archive all**, Quick chats, Idle and Snoozed **Archive all**, and Archived **Delete archived chats** (the confirm dialog above). Archiving or unpinning all is undone in one go. Drafts, Scheduled and Cleaning up have no menu.

| Section     | Holds                                                                          | Order                                     |
| ----------- | ------------------------------------------------------------------------------ | ----------------------------------------- |
| Pinned      | Pinned sessions, even if running or needing attention                          | Dragged into                              |
| Drafts      | Drafts of new chats (see [Drafts](#drafts))                                    | Most recently edited first                |
| Idle        | Everything else, including sessions needing the user or whose last turn failed | Waiting, unread, then newest created      |
| Working     | Sessions whose agent is running a turn                                         | Newest created first                      |
| Waiting     | Sessions waiting on background work (such as a timer) or in line for a lock    | Newest created first                      |
| Snoozed     | Sessions whose snooze hasn't ended, even if running                            | Soonest to wake first                     |
| Scheduled   | Scheduled drafts not due yet (see [Scheduled drafts](#scheduled-drafts))       | Soonest due first                         |
| Cleaning up | [Background jobs](#background-jobs) under way or stuck, rather than sessions   | Oldest first                              |
| Archived    | Archived sessions, even if running                                             | Most recently archived first, then newest |

A session goes to the first section that fits, in the order archived (in Cleaning up, as its job, while its worktrees are being removed), snoozed, pinned, working, waiting, idle. A chat needs attention while it waits on the user (an approval or a question) or, once stopped, while it's unread (`needsAttention.ts`). Open drafts (one-offs and due scheduled drafts) always need attention too. A session stays where it is, and its row shows a same-size dot before the title: a bright ringed blue dot (`--waiting`) while it waits on input, or a calm blue dot (`--unread`) while its last reply is unread. A pin is where the user put a chat, so it beats sorting by state: a pinned chat never moves, and the Pinned heading gets a dot while any of its chats do; the Needs attention block above the filters lists them too. The sidebar wakes itself when the next snooze ends (`useNow.ts`, which rechecks the clock every 15 seconds, as timers stop while the computer sleeps), so the session moves back without a refresh.

The sidebar row under the title and the session header use the same ordered label strip (`LabelRow.tsx`). The remote computer comes first, then repos, tags and locks. Each strip measures how many fit before paint and on resize (`sidebar/useFitRowLabels.ts`, sharing `sidebar/fitChips.ts` with the tag filter). **+N** counts all remaining items. In the header it opens those items with their usual actions. On phones the labels button opens the whole list.

### Alerts

Some rows come back by themselves, without the user doing anything: a chat whose snooze ended, and a scheduled draft that came due. They get a warning-coloured dot (`sidebar/AlertDot.tsx`), louder than unread. A woken chat keeps it until it's opened (its `readAt` is before its `snoozedUntil`, `hasWoken.ts`), and opening it clears the ended snooze (`useMarkRead.ts`). If it's already open when the snooze ends, that happens at once, or once the user is back in the window. **Mark as read** and replying clear the dot too. A due draft keeps it until it's launched, and the Drafts heading gets a dot while any is due.

### Read and unread

A session is unread when its agent has finished a turn since the user last read it: the session's `lastReplyAt` (from the sessions interface: when its latest run finished) is after its `readAt` label. That catches an agent that ends its turn with a question, which "waiting" alone misses, and also one that just says it's done; opening the chat clears it either way. An unread session shows a small dot, and needs attention once it has stopped working. Opening a session marks it read, and keeps marking it while it's open (`useMarkRead.ts`); its row menu also marks it read or unread (`markRead`). Imported chats start read, and turning this on marked every existing session read.

Each row's menu snoozes (20 minutes, 1 hour, tomorrow, or **More…**, which opens the snooze dialog: every length and coming morning, with an optional note for when the chat wakes, `sessions/snooze/SnoozeDialog.tsx`; a choice that names a day, like "Thursday", always means 9:00 that morning), pins or unpins, duplicates, archives or unarchives the session, and opens **Info** (also in the chat header's `…` menu: creation and interaction dates, permanent settings, provider session UUIDs, and raw debug records, `sessions/info/SessionInfoDialog.tsx`); `mod+shift+e`, `mod+shift+p`, `mod+d` and `mod+e` do the same for the selected chat (see the shortcuts below), with no confirmation. Archiving moves the selection to the next chat outside the archive first. Duplicating (`mod+d` for the selected chat) opens a new chat's draft with the same repos, tags and worktree setting (in worktrees if any of its repos was), but not its label, prompt, notes or pin; the copied fields count as set by the user, so the organizer leaves them alone (`drafts/duplicateDraft.ts`).

### Filtering by tag

The top of the sidebar holds the tag filter (`sidebar/SidebarFilters.tsx`) once any chat has tags; there's no search box, as finding a chat by name is the command palette's job (`mod+f`). While filtering, an **X** button clears the filter (`mod+u`). It follows the **+N** menu or the last chip when all tags fit. The strip reserves space for the button before deciding how many tags to show. The filters apply to the whole sidebar, pinned chats and drafts included: a filter is for focus, and a chat that should always show can have the tag. While filters hide chats needing attention or open drafts, a **Needs attention** block above the filters (`sidebar/AttentionBlock.tsx`) surfaces them—ordered as held triage chat first, then waiting sessions, woken chats and due scheduled drafts, unread chats, and finally open drafts (`sidebar/orderAttention.ts`), with a pencil icon marking draft rows. Future scheduled drafts stay out of it until due.

Tags work like tabs: clicking one shows just that tag (clicking it again, while it's the only one picked, clears the filter); ⌘-click (Ctrl-click elsewhere) adds a tag or takes it out, as multi-select does in Finder; shift-click hides chats with a tag (struck through) or stops hiding them. Hovering a tag for a moment shows these keys in a tooltip. Clicking a tag in a session's header filters by it too: just that tag with no filter on, or added to the tags shown when one is. A chat shows when it has none of the hidden tags and, if any are shown, any of them, or all of them once two or more are shown and **All of them** is picked. The filter offers the tags of chats that aren't archived, most used first, then alphabetically, each with how many chats have it; snoozed chats don't count, and a tag only they have shows no number (`sidebar/rankTags.ts`). A tag only archived chats have disappears from it, and leaves the selection too, say once its last chat is archived. The first nine tags take `mod+1` to `mod+9`. The filter measures itself before paint (`sidebar/useFitFilterTags.ts`, `sidebar/fitChips.ts`) to show as many tags as fit on one line, reserving room for any picked tags (which are never hidden: picking an overflow tag borrows space from optional chips on that line, and the strip only wraps once picked tags alone exceed one line). Whatever doesn't fit sits behind a **+N** button—also opened anywhere with `mod+shift+f`—that opens a searchable tag switcher listing every tag in rank order (`sidebar/TagOverflowMenu.tsx`), with number shortcuts, active state, pin/unpin buttons, and drag reordering for pinned tags. The filter is remembered on this machine (`sidebar/tagFilterAtom.ts`).

Right-clicking a tag, in the filter or a chat's header, opens its menu: add to or remove from the selection, filter it out or stop, pin it, rename it and delete it (`tags/TagContextMenu.tsx`). Renaming changes the tag on every chat that has it, archived ones included, in one go on the server (`renameTag`); a name another tag already has merges the two, and the filter follows the new name. Deleting, after a confirmation that says how many chats have the tag, removes it from all of them the same way (`deleteTag`), and from the pinned tags and the filter.

### Focus

There's almost always a message box on screen, so plain keys always type and every shortcut takes a modifier. The cursor stays in the message box: switching chats (by keyboard or a click in the sidebar) puts it there, a click on the chat's empty space or text puts it there, and typing while focus is somewhere that doesn't take text (after a click on the toolbar, say) jumps to it. Text fields, dialogs and menus keep their own typing (`shortcuts/useTypeToCompose.ts`, `sessions/focusChatOnClick.ts`).

## The toolbar and keyboard shortcuts

A toolbar runs across the top of the window, and it is also the title bar: the window has no system title bar, the toolbar is where the window is dragged from, and the system's window buttons are drawn over its far end (traffic lights at its start on macOS), in colours that follow light and dark mode (`apps/desktop/src/titleBar.ts`). The toolbar keeps clear of them with the `titlebar-area-*` CSS environment variables. Everything in it is left-aligned: a dev build's DEV badge (with its branch), new chat (the same as `mod+n`; the sidebar has no header), updates (check, download and install; a "Restart to update" button appears once one is downloaded; the app checks every 30 seconds by itself, see `apps/renderer/src/updates.ts`, and the feed's CDN can lag up to 5 minutes behind a release), the chat imports, keyboard shortcuts, repos (see [Repos](#repos)), integrations (see [Integrations](integrations.md)) and settings (a placeholder).

The toolbar stats each show an icon and a number with a tooltip (`toolbar/ToolbarStat.tsx`). `AgentStats.tsx` shows working, waiting, idle and snoozed agents. Working includes running sub-agents, with their count in the tooltip. Waiting follows the sidebar and covers background work and queued locks. A waiting parent can have several working sub-agents.

After a divider, `MachineStats.tsx` shows CPU in use across every core, memory in use, and the disk space chats take. The server sends these with the app's `machineStats` call (`apps/server/src/app/stats/`): CPU and memory every second, from Node's `os` (cheap: no files are read; on Linux, memory the OS can reclaim counts as free), and storage when watching starts and every five minutes. Storage is simplkode's data folder (the database, chat folders and uploads; the worktrees folder, which is the user's code, is left out) plus what Claude keeps for those chats in its config folder (`~/.claude`, or `CLAUDE_CONFIG_DIR`): the project folders named after chats' working folders, and the file checkpoints of their sessions. Links aren't followed, and other providers' own files aren't counted. The stats are kept apart on purpose: anything that can't be read is null and just isn't shown, and nothing else depends on them.

Shortcuts use [react-hotkeys-hook](https://react-hotkeys-hook.vercel.app). `mod` is ⌘ on macOS and Ctrl elsewhere. Every shortcut is listed once, in `apps/renderer/src/shortcuts/shortcuts.ts`, which both the handlers and the shortcuts dialog read; add new ones there.

There are two schemes, picked in onboarding or settings (Pro by default). **Pro** has every shortcut, Vim style (`J` and `K` to move). **Chill** has about ten, for what's done all the time: new chat, search, the next chat needing attention, next and previous chat (`alt+down`/`alt+up`, as in Slack), archive, snooze, stop, the sidebar, quick chats, settings and the shortcuts list. Chill's keys are always Pro's keys, so moving up to Pro never breaks what's been learned. Shortcuts stay off keys people press out of habit (`mod+s`, `mod+r`, `mod+w`), and follow VS Code, Cursor and Gmail where they can.

- **Chats**: `mod+j`/`mod+k` (or `alt+down`/`alt+up`) move to the next and previous chat (into collapsed sections too, which show as open while one of their chats is selected); `mod+shift+j`/`mod+shift+k` move between sections; `mod+l` collapses the selected chat's section, deselecting the chat, and pressed again (also after collapsing it by click) opens it and goes back to that chat; `mod+e` archives the selected chat or unarchives it (not `mod+a`, which selects all in the message box); `mod+shift+p` pins or unpins it; `mod+d` duplicates it as a new chat's draft; `mod+shift+e` (archive for now, beside `mod+e`; not `mod+s`, which people press out of habit) opens the header's snooze menu, with the keyboard in it (arrow keys and Enter, **More…** opening the snooze dialog; the same keys close it, and closing puts the cursor back in the message box); `mod+t` edits its tags; `mod+i` edits its notes; `f2` renames it in its header (not `mod+r`, which reloads the window from macOS's default menu), where the title becomes a field as wide as its text (up to `max-w-sm`), with a green confirm and a cancel button (Enter confirms, Escape cancels; `sessions/title/SessionHeading.tsx`); `mod+.` stops the open chat's agent while it runs (the parent, when a subagent is open beside it; the classic macOS "cancel", where Esc is too easily pressed closing menus), and the open quick chat's answer on that screen; `mod+y` goes to the next chat needing attention; `mod+[`/`mod+]` go to the first and last chat; `mod+u` clears the filters. `mod+1` to `mod+9` pick the tag with that number, as a click on it does, and `mod+shift+f` opens the searchable tag switcher.
- **App**: new chat (`mod+n`), search commands and chats (`mod+p` as in VS Code and Cursor, or `mod+f`; see below), show shortcuts (`mod+/`), show or hide the sidebar (`mod+b`: the resizable sidebar collapses, on both screens; dragging it shut does the same), git for the open chat's repos or else every repo (`mod+shift+g`, as in VS Code), repos (`mod+g`), integrations (`mod+shift+,`), quick chats (`mod+shift+o`), settings (`mod+,`).
- Every shortcut works while typing, but not behind a dialog.

The command palette (`mod+p` or `mod+f`, in both schemes, or the toolbar's **Search** button; `palette/CommandPalette.tsx`) lists every shortcut's action that something on screen handles, with its keys in the scheme that's on, the ways into the git dialog (see Git), and once you type, every chat, draft and repo to jump to. Actions without keys in the scheme are listed too, so the Chill scheme still reaches them. Each `useShortcut` offers its handler to the palette while it's mounted (`shortcuts/commandsAtom.ts`), so a new shortcut shows up there by itself; one that needs its keys, like `mod+1` to `mod+9`, says `inPalette: false`. Chats are every chat but archived ones (snoozed ones are marked), found by title, then tags, repos and notes (`palette/chatPaletteItems.ts`); drafts of new chats, scheduled ones included, show in italics and are found by title, then text, tags and repos (`palette/draftPaletteItems.ts`); repos are found by slug, and picking one filters the sidebar to its chats (`palette/repoPaletteItems.ts`). There are no headings: each row's icon says what kind of thing it is, one icon per kind rather than per item (`palette/PaletteRow.tsx`: a play button for a command, a speech bubble for a chat, a dashed one for a draft, a folder for a repo). Both open through `palette/openChatAtom.ts`, which the chats screen provides; when the sidebar's tag filter would hide the one picked, the filter is cleared first, and otherwise left alone (`palette/useRevealInSidebar.ts`). Search is ranked as in Berth (`palette/rankPaletteItems.ts`), best match first whatever its kind: exact, prefix, word-prefix and substring matches, with a title match always beating a keyword match; before a search only commands show. A picked item runs once the palette has closed, so a menu or dialog it opens keeps the focus. Rare actions belong here rather than on a key of their own: the single-letter keys are nearly all taken.

## Git

The Git integration (on unless turned off in Integrations, `integrations.git`) is one dialog (`git/GitDialog.tsx`), opened from the command palette on the open chat's repos (**Git: 2 repos**, by count, when it has some) or on every repo's own checkout (**Git: all repos**), and from a repo card's right-click menu (**Git…**) on just that repo's checkout, without asking which. A chat's repos are worked on in the folder the chat uses: its worktree, or the repo's checkout. Turning the integration off hides it and the new chat's worktrees option, and the server then never makes worktrees (`prepareSessionRepos`).

The dialog is a list of the repos with their status, worked by keyboard (`git/GitList.tsx`): ↑ and ↓ move, Enter runs the selected row's action, → and ← open and close a repo's details (one at a time; a click anywhere on the row but its state and action does too): its folder, branch and upstream (and why its last action failed, if it did), then its changed files, coloured by kind, and last three commits. Each row's state is a traffic light (`git/GitRowSummary.tsx`): green when clean and in step with its upstream, amber when clean but ahead, behind or unpublished, red with changes to commit. Each repo's action follows its state (`git/rowAction.ts`): **Commit** when it has changes, else **Sync**, or **Publish** when its branch has no upstream yet (choosing it is the go-ahead); a repo that isn't on a branch, or can't be read, has none. With more than one repo, two rows come first (`git/gitEntries.ts`): **Commit all** (a chat's repos only, while any has changes: there's no commit across all repos) and **Sync all**, which waits until every repo is clean. Committing asks for the message below the list (Enter commits, Escape goes back to the list); a commit is every change, untracked files included, with no staging step. Sync pulls (fast-forward only) and pushes, and refuses a repo with uncommitted changes; after **Sync all**, branches with no upstream are listed with **Publish**. The status is read again after every action (`git/useGitActions.ts`); a success shows as a green tick on the row (**✓ committed**, **✓ synced**, **✓ published**) for two seconds, in place of its state, then goes (`git/useResultFlash.ts`), while a failure stays on the row in red (`git/resultProblem.ts`).

The app calls are `gitStatus`, `gitSync` (streamed, each repo's result as it finishes) and `gitCommit`, each on a target: some of a session's repos, or every repo's checkout (or just some of them) (`apps/server/src/app/git`). They build on `packages/git` (`readStatus`, `syncBranch`, `commitAll`), whose `runGit` runs through `packages/system`'s `runProgram`, the one way the app runs a program of its own and reads its output.

## Importing chats

The toolbar's overflow menu imports chats from T3 Code and from Claude Code: each lists that app's chats and imports the ones you pick as new chats. Only the Claude conversation comes across: the other app's labels (T3's snooze, settled, archive and project) don't, and the chat is dated the day it's imported. The other app isn't changed, and its chats keep working there.

It's kept apart so it can go without trace:

- `apps/server/src/importers` finds each app's importable chats (`findImportableChats.ts` picks the app). Both look up transcripts with `claude/indexClaudeTranscripts.ts`, which maps Claude session ids to their `<session id>.jsonl` under `$CLAUDE_CONFIG_DIR/projects` (by default `~/.claude/projects`), newest copy first.
  - `t3/findT3Chats.ts` reads T3's database (`$T3CODE_HOME/userdata/statev2.sqlite`, by default under `~/.t3`) read-only. It keeps top-level chats that ran Claude and whose Claude transcript is still on disk.
  - `claude/findClaudeChats.ts` lists Claude Code's conversations with the Agent SDK's `listSessions` (which skips subagent transcripts and gives each its title: the `/rename` title, Claude's summary or the first prompt). It leaves out conversations simplkode ran itself (working folder inside the chats folder) and shows each one's working folder as its project.
- The app's `importableChats` call returns them for one app (empty when it isn't there or can't be read).
- `apps/renderer/src/importers` is the dialog (`importSources.ts` holds what it says about each app). For each picked chat, oldest first, it calls the sessions interface's [`import`](sessions-interface.md#importing) with the transcript's path, the chat's title and the last-picked Claude model.

The app records each import's source (`t3:<thread id>` or `claude:<session id>`), so the list marks chats already imported, and importing one again archives the earlier copy. A chat Claude may still be working on is marked (T3 says so; for Claude Code, its transcript changed in the last two minutes): importing it then copies the conversation as it is at that moment, so it misses the rest of the turn.

An imported chat starts in a new chat folder with no repos, wherever the conversation originally ran.
