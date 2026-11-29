// Modified from T3 Code: Simplcode's tool server serves only delegation (delegate_task,
// task_status, task_cancel), so this keeps only T3's guidance for those tools.

/** The name adapters register Simplcode's tool server under, and so the prefix of its tools. */
export const ORCHESTRATION_MCP_SERVER_NAME = "simplcode";

export const ORCHESTRATION_INSTRUCTIONS = `

## Simplcode delegation

Ordinary coding tasks need no Simplcode tools.

- Subagents: use your native tool when the child uses your provider, a model it offers and no settings beyond yours (Claude \`Agent\`, \`run_in_background:false\`). Use \`delegate_task\` for another provider's model, user-asked settings, a child the user can open and talk to, or \`delegate_task\` by name. Background agent: \`delegate_task\`, never a background \`Agent\`.
- Provider or model unavailable: say so. Never switch unasked or fall back to native tools or CLIs.
- Every new delegate review or re-check is a new \`delegate_task\` (brief, findings, objections). Fix small review findings yourself; start no delegate for them. When told to proceed without a delegate, or to run fewer, \`task_cancel\` the extras. Start no replacement.
- Follow a running delegate's \`next\`. Don't poll it (\`task_status\`, \`sleep\`, watchers, Monitor, ScheduleWakeup). Stop a delegate run you replace or no longer need with \`task_cancel\`.
- As a subagent or child, do the work yourself. Start no subagents unless your task says to.
- Simplcode tools may load late. Try the name once before you call it absent.
`;

/** For providers whose system prompt is set per session. */
export function orchestrationSystemPrompt(hasOrchestrationMcp: boolean): string | undefined {
  return hasOrchestrationMcp ? ORCHESTRATION_INSTRUCTIONS : undefined;
}

/** For providers whose instructions ride on the prompt, until they have been delivered. */
export function orchestrationPrompt(input: {
  readonly prompt: string;
  readonly hasOrchestrationMcp: boolean;
  readonly delivered: boolean;
}): string {
  // Native slash commands must remain at the start of the prompt.
  if (!input.hasOrchestrationMcp || input.delivered || input.prompt.trimStart().startsWith("/")) {
    return input.prompt;
  }
  return `<simplcode_instructions>${ORCHESTRATION_INSTRUCTIONS.trim()}</simplcode_instructions>\n\n<user_request>\n${input.prompt}\n</user_request>`;
}
