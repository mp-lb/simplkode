import { use } from "react"
import { JobsContext } from "./jobsContext"

/** The background jobs, from the nearest JobsProvider. */
export const useJobs = () => use(JobsContext)
