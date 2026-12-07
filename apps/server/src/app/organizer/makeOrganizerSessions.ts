import type { Provider } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";
import { askModel } from "../../sessions/calls/askModel.ts";
import { listSessions } from "../../sessions/calls/listSessions.ts";
import type { SessionsDeps } from "../../sessions/SessionsDeps.ts";
import { toProvider } from "../../sessions/translate/toProvider.ts";
import type { OrganizerSessions } from "./OrganizerSessions.ts";

/** The organizer's sessions calls, answered in this process by the sessions interface. */
export const makeOrganizerSessions = (
  deps: SessionsDeps,
): OrganizerSessions => ({
  list: listSessions(deps).pipe(
    Stream.runHead,
    Effect.map(Option.getOrElse(() => [])),
  ),
  providers: deps.engine.providers.pipe(
    Effect.map((providers) =>
      providers.flatMap((provider): Provider[] => {
        const ours = toProvider(provider);
        return ours === null ? [] : [ours];
      }),
    ),
  ),
  ask: (prompt, schema) => askModel(deps, { prompt, schema }),
});
