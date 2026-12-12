import type { SetupJob } from "./SetupJob"
import { startStep } from "./startStep"

/**
 * Whether a kick-off's progress is worth showing: once it fails, or once
 * its plan has repo setup to do (worktrees, setup commands). A kick-off
 * with nothing to set up only starts the agent, which takes a moment, so
 * showing it would just flash.
 */
export const showsProgress = (job: SetupJob): boolean =>
  job.phase === "failed" || job.steps.some((step) => step.id !== startStep.id)
