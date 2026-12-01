import type { FeedProps } from "../FeedProps"
import { DebugLog } from "./DebugLog"

/** Debug view: the session and each transcript entry as the server sent it. */
export function FeedRaw({ transcript }: FeedProps) {
  return (
    <>
      <DebugLog label="session" value={transcript.session} />
      {transcript.entries.map((entry) => (
        <DebugLog
          key={entry.id}
          label={`${entry.type} ${entry.id}`}
          value={entry}
        />
      ))}
      {transcript.requests.length > 0 ? (
        <DebugLog label="requests" value={transcript.requests} />
      ) : null}
    </>
  )
}
