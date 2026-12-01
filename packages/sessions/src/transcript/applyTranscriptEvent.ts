import type { Transcript } from "./Transcript.ts";
import type { TranscriptEvent } from "./TranscriptEvent.ts";

/** Folds a watch event into the transcript a client holds (null before the snapshot). */
export const applyTranscriptEvent = (
  transcript: Transcript | null,
  event: TranscriptEvent,
): Transcript | null => {
  if (event.type === "snapshot") return event.transcript;
  if (transcript === null) return null;
  if (event.type === "session")
    return { ...transcript, session: event.session };
  if (event.type === "requests")
    return { ...transcript, requests: event.requests };
  if (event.type === "queue") return { ...transcript, queue: event.queue };

  const index = transcript.entries.findIndex(
    (entry) => entry.id === event.entry.id,
  );

  const entries =
    index === -1
      ? [...transcript.entries, event.entry]
      : transcript.entries.with(index, event.entry);

  return { ...transcript, entries };
};
