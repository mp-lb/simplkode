/** Run statuses during which a session counts as busy (as in T3 Code's web app). */
export const runningStatuses = new Set([
  "preparing",
  "queued",
  "starting",
  "running",
])
