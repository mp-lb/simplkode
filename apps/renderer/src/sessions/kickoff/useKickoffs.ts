import { use } from "react"
import { KickoffContext } from "./kickoffContext"

/** The drafts being kicked off; needs a `KickoffProvider` above. */
export function useKickoffs() {
  const kickoffs = use(KickoffContext)
  if (!kickoffs) throw new Error("useKickoffs needs a KickoffProvider")
  return kickoffs
}
