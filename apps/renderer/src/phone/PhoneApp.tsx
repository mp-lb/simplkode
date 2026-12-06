import { TooltipProvider } from "@/components/ui/tooltip"
import { SessionsConnectionProvider } from "../server/SessionsConnectionProvider"
import { SessionsDataProvider } from "../sessions/data/SessionsDataProvider"
import { DraftsProvider } from "../sessions/drafts/DraftsProvider"
import { JobsProvider } from "../jobs/JobsProvider"
import type { PhoneRemote } from "./PhoneRemote"
import { PhoneSessionsScreen } from "./PhoneSessionsScreen"
import { PhoneUnpaired } from "./PhoneUnpaired"

/** The phone page: Simplcode's sessions, through the paired computer. */
export function PhoneApp({ remote }: { remote: PhoneRemote | null }) {
  if (!remote) return <PhoneUnpaired />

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
