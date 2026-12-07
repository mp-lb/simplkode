import type { Transcript, TranscriptEvent } from "@mp-lb/simplkode-sessions";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * The events that turn `previous` into `next` for a watching client: a
 * snapshot first, then only what changed. Entries that disappear or move
 * (history the engine rewrote) resend the whole transcript.
 */
export const diffTranscript = (
  previous: Transcript | null,
  next: Transcript,
): TranscriptEvent[] => {
  if (previous === null) return [{ type: "snapshot", transcript: next }];

  const rewritten = previous.entries.some(
    (entry, index) => next.entries[index]?.id !== entry.id,
  );
  if (rewritten) return [{ type: "snapshot", transcript: next }];

  const events: TranscriptEvent[] = [];
  if (!same(previous.session, next.session))
    events.push({ type: "session", session: next.session });
  next.entries.forEach((entry, index) => {
    if (!same(previous.entries[index], entry))
      events.push({ type: "entry", entry });
  });
  if (!same(previous.requests, next.requests))
    events.push({ type: "requests", requests: next.requests });
  if (!same(previous.queue, next.queue))
    events.push({ type: "queue", queue: next.queue });

  return events;
};
