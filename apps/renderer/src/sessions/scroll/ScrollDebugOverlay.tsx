import type { FollowChange } from "./FollowChange"

type ScrollDebugOverlayProps = {
  following: boolean
  /** Newest first. */
  changes: readonly FollowChange[]
}

/**
 * Shows whether the transcript follows its newest entry and what last
 * changed that, to catch follow being dropped without the person noticing.
 */
export function ScrollDebugOverlay({
  following,
  changes,
}: ScrollDebugOverlayProps) {
  return (
    <div className="pointer-events-none absolute top-2 right-4 z-10 max-w-80 rounded-md border bg-background/90 p-2 font-mono text-[11px] shadow-sm">
      <div className={following ? "text-green-600" : "text-destructive"}>
        {following ? "Following" : "Not following"}
      </div>
      {changes.map((change, index) => (
        <div key={`${change.at}-${index}`} className="text-muted-foreground">
          {new Date(change.at).toLocaleTimeString()}{" "}
          {change.following ? "on" : "off"}: {change.reason}
        </div>
      ))}
    </div>
  )
}
