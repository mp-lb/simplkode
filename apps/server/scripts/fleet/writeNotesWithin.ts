// simplkode dev tool (not from T3 Code).
import type { AppClient } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import { writeNotes } from "./writeNotes.ts";

/**
 * Writes a session's notes, trying again while calls fail, for up to `ms`:
 * what a person does when a change doesn't go through. Says how the last
 * try ended.
 */
export const writeNotesWithin = (
  app: AppClient,
  id: SessionId,
  notes: string,
  ms = 15_000,
) =>
  Effect.gen(function* () {
    const started = Date.now();
    for (;;) {
      const ended = yield* writeNotes(app, id, notes, ms);
      if (ended !== "failed" || Date.now() - started > ms) return ended;
      yield* Effect.sleep("250 millis");
    }
  });
