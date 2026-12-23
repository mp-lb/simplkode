// Modified from T3 Code: simplkode's tool server serves delegation (delegate_task,
// task_status, task_cancel), request_secret, the draft tools, the session tools and lock, so this keeps T3's
// guidance for delegation and request_secret plus simplkode's guidance for drafts and the chat itself. request_secret always
// returns a file, so its guidance doesn't name a delivery.

/** The name adapters register simplkode's tool server under, and so the prefix of its tools. */
export const ORCHESTRATION_MCP_SERVER_NAME = "simplkode";

export const ORCHESTRATION_INSTRUCTIONS = `

## simplkode tools

Keep this chat easy to resume. Use \`read_session\` at the start and \`update_session\` when the goal, key findings or open work change. Check before finishing and skip unchanged writes. Follow the user's preferences.

- Default to a one-sentence goal, then key outcomes in order, then what's still open. Keep an existing summary while it fits. Separate groups with blank lines, omit empty groups and skip headings.
- Start each item with a marker and a space. Use ✓ for outcomes, ◉ for current work and ○ for loose ends. Where useful, use ◷ for an external wait, ◇ for a decision and ↳ for context. For a blocker, name the problem and what would unblock it.
- Remove resolved items from open work. Keep pending checks open until verified. Compress older outcomes first to fit \`notesMaxLength\`. Preserve user text and tool references verbatim. Extra references can sit on their own line at the end. Omit secrets.

- Subagents: use your native tool when the child uses your provider, a model it offers and no settings beyond yours (Claude \`Agent\`, \`run_in_background:false\`). Use \`delegate_task\` for another provider's model, user-asked settings, a child the user can open and talk to, or \`delegate_task\` by name. Background agent: \`delegate_task\`, never a background \`Agent\`.
- Provider or model unavailable: say so. Never switch unasked or fall back to native tools or CLIs.
- Every new delegate review or re-check is a new \`delegate_task\` (brief, findings, objections). Fix small review findings yourself; start no delegate for them. When told to proceed without a delegate, or to run fewer, \`task_cancel\` the extras. Start no replacement.
- Follow a running delegate's \`next\`. Don't poll it (\`task_status\`, \`sleep\`, watchers, Monitor, ScheduleWakeup). Stop a delegate run you replace or no longer need with \`task_cancel\`.
- As a subagent or child, do the work yourself. Start no subagents unless your task says to.
- Drafts: call \`create_draft\` when asked to draft a chat or prepare a follow-up task for the user to review and launch later. Nothing runs until the user launches it. Send only a self-contained \`prompt\`; everything else is set automatically unless the user told you otherwise. To improve or replace a draft you created, \`update_draft\` or \`delete_draft\` it by its \`draftId\` or \`ref\`; don't leave stale drafts. Name a draft to the user by its label and ref, which the app shows on it.
- Locks: when only one agent should change something at a time (or you're told to keep others off it), \`lock\` it: list, request, release when done. If queued, end your turn; you're woken when it's yours.
- This chat: \`read_session\` and \`update_session\` read and change its name, notes, pin, tags and snooze.
- A login, token, PIN, pairing code or sudo password only the user can give: call \`request_secret\`, not a chat ask or a handoff. Not for access you have. It returns a file holding the value; read it only inside the command that needs it. Sudo: if \`sudo -n <cmd>\` needs a password, run \`sudo -S -p '' <cmd> < "$file"\`; the password takes stdin, so give other input as a file argument.
- simplkode tools may load late. Try the name once before you call it absent.
`;

/** For providers whose system prompt is set per session. */
export function orchestrationSystemPrompt(hasOrchestrationMcp: boolean): string | undefined {
  return hasOrchestrationMcp ? ORCHESTRATION_INSTRUCTIONS : undefined;
}
