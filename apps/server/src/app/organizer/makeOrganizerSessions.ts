import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import { askModel } from "../../sessions/calls/askModel.ts";
import { listSessions } from "../../sessions/calls/listSessions.ts";
import { updateSession } from "../../sessions/calls/updateSession.ts";
import { watchSession } from "../../sessions/calls/watchSession.ts";
import type { SessionsDeps } from "../../sessions/SessionsDeps.ts";
import type { OrganizerSessions } from "./OrganizerSessions.ts";

/** The organizer's sessions calls, answered in this process by the sessions interface. */
export const makeOrganizerSessions = (
  deps: SessionsDeps,
): OrganizerSessions => ({
  list: listSessions(deps),
  transcript: (id) =>
    watchSession(deps, { id }).pipe(
      Stream.runHead,
      Effect.flatMap((first) =>
        Option.isSome(first) && first.value.type === "snapshot"
          ? Effect.succeed(first.value.transcript)
          : Effect.fail(new Error(`No transcript for session ${id}.`)),
      ),
    ),
  rename: (id, title) => updateSession(deps, { id, title }),
  ask: (prompt, schema) => askModel(deps, { prompt, schema }),
});
