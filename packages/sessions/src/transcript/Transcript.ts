import * as Schema from "effect/Schema";
import { PendingRequest } from "../requests/PendingRequest.ts";
import { Session } from "../session/Session.ts";
import { Entry } from "./Entry.ts";
import { QueuedPrompt } from "./QueuedPrompt.ts";

/** Everything a client needs to show one session. */
export const Transcript = Schema.Struct({
  session: Session,
  entries: Schema.Array(Entry),
  requests: Schema.Array(PendingRequest),
  /** Prompts waiting for the current turn to end, next first. */
  queue: Schema.Array(QueuedPrompt),
});
export type Transcript = typeof Transcript.Type;
