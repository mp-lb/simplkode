import { useTranscript } from "./data/useTranscript"
import { useEarlierPages } from "./feed/t3like/useEarlierPages"
import { useFeedWindow } from "./feed/t3like/useFeedWindow"
import { LoadedSessionView } from "./LoadedSessionView"
import { SessionLoading } from "./SessionLoading"
import type { SessionViewProps } from "./SessionViewProps"

/**
 * A session. It appears whole, once both its transcript and its feed have
 * arrived, rather than piece by piece; until then, a loading state that
 * shows only when the load is slow, as over remote control.
 */
export function SessionView(props: SessionViewProps) {
  const transcript = useTranscript(props.id)
  const earlier = useEarlierPages(props.id)
  const feedWindow = useFeedWindow(props.id, earlier.pages)

  if (transcript === null || feedWindow === null)
    return (
      <SessionLoading
        headerStart={props.headerStart}
        headerEnd={props.headerEnd}
      />
    )

  return (
    <LoadedSessionView
      {...props}
      transcript={transcript}
      feedWindow={feedWindow}
      earlier={earlier}
    />
  )
}
