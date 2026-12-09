import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import { listSessions } from "../../sessions/calls/listSessions.ts";
import { stopSession } from "../../sessions/calls/stopSession.ts";
import type { SessionsDeps } from "../../sessions/SessionsDeps.ts";

/**
 * Stops a session's agent if it's busy (working, waiting on background work,
 * or waiting on the user), as before archiving it, so it doesn't carry on
 * in a worktree that's being removed. A failed stop is logged, not raised.
 */
export const stopBusySession = (deps: SessionsDeps, id: SessionId) =>
  Effect.gen(function* () {
    const sessions = yield* listSessions(deps).pipe(
      Stream.runHead,
      Effect.map(Option.getOrElse(() => [])),
    );
    const session = sessions.find((session) => session.id === id);
    if (session === undefined) return;
    if (session.status === "idle" || session.status === "failed") return;
    yield* stopSession(deps, { id });
  }).pipe(Effect.catchCause(Effect.logWarning));
