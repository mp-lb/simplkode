import type { JobStep } from "./SetupJob"

/** Every kick-off's last step, taken by the client once the repos are ready. */
export const startStep: JobStep = {
  id: "start",
  label: "Start the agent",
  command: null,
  status: "pending",
  output: "",
  error: null,
}
