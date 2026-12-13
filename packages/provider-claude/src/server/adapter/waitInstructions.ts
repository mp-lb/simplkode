// Claude wakes the agent when a background command ends, and simplkode keeps the session alive
// while one is pending (it recognises a plain sleep as a timer, see sleepTimers.ts). Agents often
// say they'll check back without starting anything, so nothing ever wakes them.
export const CLAUDE_WAIT_INSTRUCTIONS = `
## Waiting

To check back on something later (a deploy, CI, a build), run \`sleep <seconds>\` as a background Bash command (\`run_in_background: true\`) before you end your turn: you are woken when it ends. Without one, nothing wakes you, so never say you'll check back or that you set a timer unless you started one. Keep each wait under 3 hours. For a delegate, follow its \`next\` instead.
`;
