import type { ReactNode } from "react"
import { FullScreenLoading } from "@/components/ui-states/full-screen-loading"
import { RetryErrorState } from "@/components/ui-states/ui-states"
import { useSessionsConnectionState } from "./server/useSessionsConnectionState"
import { useSessionsData } from "./sessions/data/useSessionsData"
import { useDrafts } from "./sessions/drafts/useDrafts"

/**
 * Holds a full-screen loading state until the local server has connected and
 * delivered the initial chat list, labels, repos and drafts, so the window
 * never flashes an empty sidebar. Snapshot streams keep their last value across
 * retries, so once ready the app stays mounted.
 */
export function StartupGate({ children }: { children: ReactNode }) {
  const { connection, error, retry } = useSessionsConnectionState()
  const { sessions, labels, repos } = useSessionsData()
  const { byId: drafts } = useDrafts()

  if (
    connection !== null &&
    sessions !== null &&
    labels !== null &&
    repos !== null &&
    drafts !== null
  ) {
    return <>{children}</>
  }

  if (error) {
    return (
      <main className="grid h-svh w-full place-items-center bg-background p-6 [-webkit-app-region:drag]">
        <div className="[-webkit-app-region:no-drag]">
          <RetryErrorState
            title="Could not connect to simplkode"
            description={error}
            onRetry={retry}
          />
        </div>
      </main>
    )
  }

  return (
    <FullScreenLoading
      label="Loading chats"
      className="h-svh min-h-0 [-webkit-app-region:drag]"
    />
  )
}
