import type { Job } from "@mp-lb/simplcode-app"
import { createContext } from "react"

/** The background jobs under way or stuck, oldest first; empty until loaded. */
export const JobsContext = createContext<ReadonlyArray<Job>>([])
