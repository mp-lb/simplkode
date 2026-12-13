// Claude owns execution and wakeups. The mark tells simplkode which results matter.
export const CLAUDE_WAIT_INSTRUCTIONS = `
## Waiting

When you need a command's result later (tests, CI, a deploy), start it with Bash run_in_background or Monitor. Before ending your turn, call background_wait with taskIds containing the returned IDs. Only end the turn to wait for matched tasks. Claude wakes you when they finish. If only the user can finish one (a sign-in), mark it separately with needsUserAction: true.
For a timer, start a background sleep under 3 hours. Never promise to check back without a wakeup. Leave dev servers unmarked. Clear a wait with waiting: false if you no longer need it. For delegates follow their next instruction.
`;
