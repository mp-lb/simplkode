// simplkode dev tool (not from T3 Code).
import {
  applyTranscriptEvent,
  type SessionId,
  type SessionsClient,
  type Transcript,
} from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

/** Prints a session's transcript as it streams, until `done` says to stop. */
export const followSession = (
  client: SessionsClient,
  id: SessionId,
  done: (transcript: Transcript) => boolean,
) =>
  Effect.gen(function* () {
    let transcript: Transcript | null = null;
    yield* client.watch({ id }).pipe(
      Stream.tap((event) =>
        Effect.sync(() => {
          transcript = applyTranscriptEvent(transcript, event);
          if (event.type === "entry")
            console.log(
              `  [${event.entry.type}]`,
              JSON.stringify(event.entry).slice(0, 240),
            );
          if (event.type === "session")
            console.log(`  [status] ${event.session.status}`);
          if (event.type === "requests" && event.requests.length > 0)
            console.log(
              `  [requests]`,
              JSON.stringify(event.requests).slice(0, 240),
            );
        }),
      ),
      Stream.takeUntil(() => transcript !== null && done(transcript)),
      Stream.runDrain,
      Effect.timeout("180 seconds"),
    );
    return transcript as unknown as Transcript;
  });
