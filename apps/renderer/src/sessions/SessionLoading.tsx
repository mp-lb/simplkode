import type { ReactNode } from "react"
import { DelayedLoading } from "@/components/DelayedLoading"
import { LoadingState } from "@/components/ui-states/ui-states"

/**
 * In a session's place while it loads, once the load is slow: its header's
 * own controls (such as back, on a phone) and a loader filling the rest.
 */
export function SessionLoading({
  headerStart,
  headerEnd,
}: {
  headerStart?: ReactNode
  headerEnd?: ReactNode
}) {
  return (
    <DelayedLoading>
      <div className="flex h-full min-h-0 flex-1 flex-col">
        <header className="flex h-10 shrink-0 items-center gap-2 border-b px-4">
          {headerStart}
          <div className="flex-1" />
          {headerEnd}
        </header>
        <LoadingState
          label="Loading chat"
          containerClassName="min-h-0 flex-1"
        />
      </div>
    </DelayedLoading>
  )
}
