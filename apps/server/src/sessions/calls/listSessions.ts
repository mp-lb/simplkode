import type { Session } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { toSession } from "../translate/toSession.ts";
import { batchWithin } from "./batchWithin.ts";

/** Every session, most recently active first, re-sent whenever any changes. */
export const listSessions = (
  deps: SessionsDeps,
): Stream.Stream<ReadonlyArray<Session>> => {
  const read = deps.engine.activeThreads.pipe(
    Effect.map((threads) =>
      threads
        .map(({ thread, workingSubagents }) => ({
          ...toSession(thread),
          ...(workingSubagents ? { workingSubagents } : {}),
        }))
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    ),
  );

  return Stream.fromEffect(read).pipe(
    Stream.concat(
      deps.engine.threadListChanges.pipe(
        batchWithin,
        Stream.mapEffect(() => read),
      ),
    ),
    Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    Stream.orDie,
    Stream.withSpan("sessions.list"),
    Stream.tapCause(Effect.logError),
  );
};
