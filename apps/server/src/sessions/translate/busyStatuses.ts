/** The engine's run statuses during which the agent is working. */
export const busyStatuses: ReadonlySet<string> = new Set([
  "queued",
  "starting",
  "running",
  "waiting",
]);
