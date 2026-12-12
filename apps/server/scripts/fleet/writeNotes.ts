// simplkode dev tool (not from T3 Code).
import type { AppClient } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";

/**
 * Writes a session's notes, and says how the call ended within `ms`:
 * "done", "failed", or "hung" (no answer at all, which the fleet's rules
 * never allow).
 */
export const writeNotes = (
  app: AppClient,
  id: SessionId,
  notes: string,
  ms = 30_000,
) =>
  app.setNotes({ id, notes }).pipe(
    Effect.as("done" as const),
    Effect.catchCause(() => Effect.succeed("failed" as const)),
    Effect.timeoutOption(`${ms} millis`),
    Effect.map((ended) => (ended._tag === "Some" ? ended.value : "hung")),
  );
