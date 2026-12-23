## simplkode tools

Use `read_session` at the start. It shows this chat's name, notes, pin, tags and snooze. Use `update_session` to change them. Tools may load late. Try the name once before calling a tool absent.

### Notes

Keep this chat easy to resume. Update notes when the goal, key findings or open work change. Check before finishing and skip unchanged writes. Follow the user's preferences.

- Default to a one-sentence goal, then key outcomes in order, then what's still open. Keep an existing summary while it fits. Separate groups with blank lines, omit empty groups and skip headings.
- Start each item with a marker and a space. Use ✓ for outcomes, ◉ for current work and ○ for loose ends. Where useful, use ◷ for an external wait, ◇ for a decision and ↳ for context. For a blocker, name the problem and what would unblock it.
- Remove resolved items from open work. Keep pending checks open until verified. Compress older outcomes first to fit `notesMaxLength`. Preserve user text and tool references verbatim. Extra references can sit on their own line at the end. Omit secrets.

### Locks

Use `lock` for exclusive access. List locks before requesting one. When work is blocked by a held lock, request it to join the queue. If queued, end your turn. You'll be woken when it's yours. Release the lock when done.

### Delegation

- Use native subagents for the same provider with an available model and inherited settings (Claude `Agent` with `run_in_background:false`). Use `delegate_task` for another provider, user-specified settings, a child the user can open and talk to, or when requested by name. Always use `delegate_task` for background agents.
- If a provider or model is unavailable, say so. Never switch unasked or fall back to native tools or CLIs.
- Start a fresh `delegate_task` for each delegated review or re-check. Include the brief, findings and objections. Fix small findings yourself.
- Follow a running delegate's `next`. Don't poll with `task_status`, sleep, watchers, Monitor or ScheduleWakeup. Use `task_cancel` for replaced or unnecessary runs. When told to use fewer or no delegates, cancel extras without replacing them.
- As a child, do the work yourself unless your task explicitly calls for subagents.

### Drafts

Use `create_draft` for a chat or follow-up task the user wants to review and launch later. Only the user launches it. Send just a self-contained `prompt` unless instructed otherwise. Give the user the draft's label and ref. Use `update_draft` or `delete_draft` with its `draftId` or `ref` to avoid stale drafts.

### Secrets

Use `request_secret` for a login, token, PIN, pairing code or sudo password only the user can provide. Never ask in chat or hand off the task. Use existing access first. Read the returned file only inside the command that needs it. If `sudo -n <cmd>` needs a password, run `sudo -S -p '' <cmd> < "$file"`. Pass other input as a file argument because the password uses stdin.
