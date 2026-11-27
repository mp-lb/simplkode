import * as Schema from "effect/Schema";
import { PendingRequest } from "../requests/PendingRequest.ts";
import { Session } from "../session/Session.ts";
import { Entry } from "./Entry.ts";
import { Transcript } from "./Transcript.ts";

/**
 * A change to a watched session. The first event is always a `snapshot`.
 * - `session`: the summary changed (status, title, model or access);
 * - `entry`: an entry was added, or replaced the entry with the same id;
 * - `requests`: the full set of pending requests changed.
 */
export const TranscriptEvent = Schema.Union([
  Schema.Struct({ type: Schema.Literal("snapshot"), transcript: Transcript }),
  Schema.Struct({ type: Schema.Literal("session"), session: Session }),
  Schema.Struct({ type: Schema.Literal("entry"), entry: Entry }),
  Schema.Struct({
    type: Schema.Literal("requests"),
    requests: Schema.Array(PendingRequest),
  }),
]);
export type TranscriptEvent = typeof TranscriptEvent.Type;
