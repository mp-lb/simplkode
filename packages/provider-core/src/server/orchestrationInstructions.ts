// Modified from T3 Code: simplkode's tool server serves delegation (delegate_task,
// task_status, task_cancel), request_secret, create_draft and the notes tools, so this keeps T3's
// guidance for delegation and request_secret plus simplkode's guidance for drafts and notes. request_secret always
// returns a file, so its guidance doesn't name a delivery.

/** The name adapters register simplkode's tool server under, and so the prefix of its tools. */
export const ORCHESTRATION_MCP_SERVER_NAME = "simplkode";

export const ORCHESTRATION_INSTRUCTIONS = `

## simplkode tools

Ordinary coding tasks need no simplkode tools.

- Subagents: use your native tool when the child uses your provider, a model it offers and no settings beyond yours (Claude \`Agent\`, \`run_in_background:false\`). Use \`delegate_task\` for another provider's model, user-asked settings, a child the user can open and talk to, or \`delegate_task\` by name. Background agent: \`delegate_task\`, never a background \`Agent\`.
- Provider or model unavailable: say so. Never switch unasked or fall back to native tools or CLIs.
- Every new delegate review or re-check is a new \`delegate_task\` (brief, findings, objections). Fix small review findings yourself; start no delegate for them. When told to proceed without a delegate, or to run fewer, \`task_cancel\` the extras. Start no replacement.
- Follow a running delegate's \`next\`. Don't poll it (\`task_status\`, \`sleep\`, watchers, Monitor, ScheduleWakeup). Stop a delegate run you replace or no longer need with \`task_cancel\`.
- As a subagent or child, do the work yourself. Start no subagents unless your task says to.
- Drafts: call \`create_draft\` when asked to draft a chat or prepare a follow-up task for the user to review and launch later. Nothing runs until the user launches it. Write a self-contained \`prompt\`; omit fields (\`title\`, \`repos\`, \`worktrees\`, \`tags\`, \`provider\`, \`model\`) you want preparation to pick instead.
- Notes: this chat's notes are the user's short private notes under its header (they have a hard character limit). When asked to change them, \`read_notes\` then \`write_notes\` with the whole new text.
- A login, token, PIN, pairing code or sudo password only the user can give: call \`request_secret\`, not a chat ask or a handoff. Not for access you have. It returns a file holding the value; read it only inside the command that needs it. Sudo: if \`sudo -n <cmd>\` needs a password, run \`sudo -S -p '' <cmd> < "$file"\`; the password takes stdin, so give other input as a file argument.
- simplkode tools may load late. Try the name once before you call it absent.
`;

/** For providers whose system prompt is set per session. */
export function orchestrationSystemPrompt(hasOrchestrationMcp: boolean): string | undefined {
  return hasOrchestrationMcp ? ORCHESTRATION_INSTRUCTIONS : undefined;
}
