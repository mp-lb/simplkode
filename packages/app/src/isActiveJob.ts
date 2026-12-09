import type { Job } from "./Job.ts";

/** Whether a job is still the user's concern: running or stuck, not done. */
export const isActiveJob = (job: Job): boolean => job.state !== "done";
