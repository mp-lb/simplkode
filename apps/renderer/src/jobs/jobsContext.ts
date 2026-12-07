import type { Job } from "@mp-lb/simplkode-app"
import { createContext } from "react"

/** The background jobs under way or stuck, oldest first; empty until loaded. */
export const JobsContext = createContext<ReadonlyArray<Job>>([])
