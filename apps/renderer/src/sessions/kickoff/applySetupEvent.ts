import type { SetupEvent } from "@mp-lb/simplkode-app"
import type { JobStep, SetupJob } from "./SetupJob"
import { startStep } from "./startStep"
import { trimOutput } from "./trimOutput"

const updateStep = (
  job: SetupJob,
  id: string,
  change: (step: JobStep) => Partial<JobStep>
): SetupJob => ({
  ...job,
  steps: job.steps.map((step) =>
    step.id === id ? { ...step, ...change(step) } : step
  ),
})

/**
 * A kick-off with one of the server's setup events applied. The plan keeps
 * the client's own last step (starting the agent); `ready` leaves the job
 * running, for the client to start the session.
 */
export function applySetupEvent(job: SetupJob, event: SetupEvent): SetupJob {
  switch (event._tag) {
    case "plan":
      return {
        ...job,
        steps: [
          ...event.steps.map(
            (step): JobStep => ({
              ...step,
              status: "pending",
              output: "",
              error: null,
            })
          ),
          startStep,
        ],
      }
    case "started":
      return updateStep(job, event.step, () => ({ status: "running" }))
    case "output":
      return updateStep(job, event.step, (step) => ({
        output: trimOutput(step.output, event.text),
      }))
    case "done":
      return updateStep(job, event.step, () => ({ status: "done" }))

    case "failed": {
      const blamed = job.steps.some((step) => step.id === event.step)

      return {
        ...updateStep(job, event.step, () => ({
          status: "failed",
          error: event.message,
        })),
        phase: "failed",
        error: blamed ? null : event.message,
      }
    }

    case "ready":
      return job
  }
}
