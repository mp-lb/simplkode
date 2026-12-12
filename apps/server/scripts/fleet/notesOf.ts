// simplkode dev tool (not from T3 Code).
import type { AppClient } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";

/**
 * A session's notes as the computer has them now: a label call that needs
 * no model, so scenarios can check that writes landed (or didn't). Reads
 * are safe to repeat, so it tries for up to 15 seconds while calls fail.
 */
export const notesOf = (app: AppClient, id: SessionId) =>
  app.labels().pipe(
    Stream.runHead,
    Effect.map((found) =>
      found._tag === "Some"
        ? (found.value.find((labels) => labels.id === id)?.notes ?? "")
        : "",
    ),
    Effect.retry({ times: 60, schedule: Schedule.spaced("250 millis") }),
  );
