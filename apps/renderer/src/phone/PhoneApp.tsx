import { TooltipProvider } from "@/components/ui/tooltip"
import { SessionsConnectionProvider } from "../server/SessionsConnectionProvider"
import { SessionsDataProvider } from "../sessions/data/SessionsDataProvider"
import { DraftsProvider } from "../sessions/drafts/DraftsProvider"
import { JobsProvider } from "../jobs/JobsProvider"
import { PhonePinEntry } from "./PhonePinEntry"
import type { PhoneRemote } from "./PhoneRemote"
import { PhoneSessionsScreen } from "./PhoneSessionsScreen"
import { PhoneSignIn } from "./PhoneSignIn"
import { useRemoteStatus } from "./useRemoteStatus"

/** The phone page: simplkode's sessions, through your computer. */
export function PhoneApp({ remote }: { remote: PhoneRemote | null }) {
  if (!remote) return <PhoneSignIn />

  return <PairedPhoneApp remote={remote} />
}

// Signed in: the PIN until paired, then the sessions.
function PairedPhoneApp({ remote }: { remote: PhoneRemote }) {
  const status = useRemoteStatus(remote)
  if (status === "needsPin" || status === "pairing")
    return <PhonePinEntry remote={remote} />

  return (
    <SessionsConnectionProvider connect={remote.connect}>
      <SessionsDataProvider>
        <DraftsProvider>
          <JobsProvider>
            <TooltipProvider>
              <div className="flex h-dvh flex-col">
                <PhoneSessionsScreen remote={remote} />
              </div>
            </TooltipProvider>
          </JobsProvider>
        </DraftsProvider>
      </SessionsDataProvider>
    </SessionsConnectionProvider>
  )
}
