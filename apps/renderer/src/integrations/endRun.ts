import type { IntegrationRun } from "./IntegrationRun"

/** A run that has just ended, done, failed or stopped, with what to tell the user. */
export const endRun = (
  run: IntegrationRun,
  status: "done" | "failed" | "stopped",
  outcome: string
): IntegrationRun => ({
  ...run,
  status,
  progress: null,
  prompt: null,
  outcome,
  finishedAt: Date.now(),
})
