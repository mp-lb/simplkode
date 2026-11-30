import { use } from "react"
import { DraftsContext } from "./draftsContext"

/** The app's drafts, from the nearest DraftsProvider. */
export const useDrafts = () => use(DraftsContext)
