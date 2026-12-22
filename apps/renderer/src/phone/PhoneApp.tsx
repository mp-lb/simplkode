import { useSyncExternalStore } from "react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { SessionsConnectionProvider } from "../server/SessionsConnectionProvider"
import { SessionsDataProvider } from "../sessions/data/SessionsDataProvider"
import { DraftsProvider } from "../sessions/drafts/DraftsProvider"
import { JobsProvider } from "../jobs/JobsProvider"
import type { PhoneRemote } from "./PhoneRemote"
import { PhoneListState } from "./PhoneListState"
import { PhoneSessionsScreen } from "./PhoneSessionsScreen"
import { PhoneSignIn } from "./PhoneSignIn"
import { PhoneUpdateButton } from "./PhoneUpdateButton"

/** The phone page: simplkode's sessions, through your computer. */
export function PhoneApp({ remote }: { remote: PhoneRemote | null }) {
  if (!remote) return <PhoneSignIn />

  return <SignedInPhoneApp remote={remote} />
}

// Signed in: the sessions, across the account's computers, once it knows
// one (until then, where it's at).
function SignedInPhoneApp({ remote }: { remote: PhoneRemote }) {
  const hasComputer = useSyncExternalStore(
    remote.onChange,
    () => remote.computers().length > 0
  )

  if (!hasComputer)
    return (
      <div className="flex h-dvh flex-col">
        <PhoneUpdateButton />
        <PhoneListState remote={remote} />
      </div>
    )

  return (
    <SessionsConnectionProvider connect={async () => remote.connection}>
      <SessionsDataProvider>
        <DraftsProvider>
          <JobsProvider>
            <TooltipProvider>
              <div className="flex h-dvh flex-col">
                <PhoneUpdateButton />
                <PhoneSessionsScreen remote={remote} />
              </div>
            </TooltipProvider>
          </JobsProvider>
        </DraftsProvider>
      </SessionsDataProvider>
    </SessionsConnectionProvider>
  )
}
