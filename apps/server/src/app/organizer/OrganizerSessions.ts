import type { Session, SessionId, Transcript } from "@mp-lb/simplcode-sessions";
import type * as Effect from "effect/Effect";
import type * as Stream from "effect/Stream";

/** The sessions interface calls the organizer uses, like any other client. */
export interface OrganizerSessions {
  /** Every top-level session, re-sent whenever any changes. */
  readonly list: Stream.Stream<ReadonlyArray<Session>>;
  /** A session's transcript now. */
  readonly transcript: (id: SessionId) => Effect.Effect<Transcript, unknown>;
  readonly rename: (
    id: SessionId,
    title: string,
  ) => Effect.Effect<void, unknown>;
  /** A one-off JSON question to the server's text generation model. */
  readonly ask: (
    prompt: string,
    schema: Record<string, unknown>,
  ) => Effect.Effect<unknown, unknown>;
}
