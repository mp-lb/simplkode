import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionLabelsStore } from "../../../app/makeSessionLabels.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { callerSessionId } from "../callerSessionId.ts";
import type { ChatNames } from "./ChatNames.ts";
import { readSession } from "./readSession.ts";
import type { SessionDetails } from "./SessionDetails.ts";
import type { UpdateSessionInput } from "./UpdateSessionInput.ts";

const snoozeTime = (value: string) => {
  const time = Date.parse(value);
  return Number.isNaN(time)
    ? Effect.fail(
        new OrchestratorMcpFailure({
          code: "invalid_request",
          message: `snoozeUntil must be an ISO 8601 time, not "${value}".`,
        }),
      )
    : Effect.succeed(new Date(time).toISOString());
};

/**
 * Changes the calling chat's name and labels, as the user would from its
 * menu; only the fields given change, and the user sees them at once.
 */
export const updateSession = (
  deps: {
    readonly labels: Pick<
      SessionLabelsStore,
      "current" | "setNotes" | "pin" | "setTags" | "snooze"
    >;
    readonly names: ChatNames;
  },
  scope: McpInvocationScope,
  input: UpdateSessionInput,
): Effect.Effect<SessionDetails, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const id = yield* callerSessionId(scope, "update_session");
    const until =
      input.snoozeUntil == null
        ? input.snoozeUntil
        : yield* snoozeTime(input.snoozeUntil);
    if (input.name !== undefined) yield* deps.names.set(id, input.name);
    if (input.notes !== undefined) yield* deps.labels.setNotes(id, input.notes);
    if (input.tags !== undefined) yield* deps.labels.setTags(id, input.tags);
    if (input.pinned !== undefined) yield* deps.labels.pin(id, input.pinned);
    // Snoozing unpins, so it comes after pinning; a note alone keeps the snooze as it is.
    if (until !== undefined)
      yield* deps.labels.snooze(id, until, input.snoozeNote);
    else if (input.snoozeNote !== undefined) {
      const current = (yield* deps.labels.current).find(
        (label) => label.id === id,
      );
      yield* deps.labels.snooze(
        id,
        current?.snoozedUntil ?? null,
        input.snoozeNote,
      );
    }
    return yield* readSession(deps, scope, "update_session");
  });
