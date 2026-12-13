import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import type { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionLabelsStore } from "../../../app/makeSessionLabels.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { callerSessionId } from "../callerSessionId.ts";
import type { ChatNames } from "./ChatNames.ts";
import type { SessionDetails } from "./SessionDetails.ts";

/** What the calling chat looks like in simplkode: its name and the user's labels on it. */
export const readSession = (
  deps: {
    readonly labels: Pick<SessionLabelsStore, "current">;
    readonly names: Pick<ChatNames, "get">;
  },
  scope: McpInvocationScope,
  operation = "read_session",
): Effect.Effect<SessionDetails, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const id = yield* callerSessionId(scope, operation);
    const labels = (yield* deps.labels.current).find(
      (label) => label.id === id,
    );
    return {
      name: yield* deps.names.get(id),
      notes: labels?.notes ?? "",
      notesMaxLength: NOTES_MAX_LENGTH,
      pinned: labels?.pinnedAt != null,
      tags: labels?.tags ?? [],
      snoozedUntil: labels?.snoozedUntil ?? null,
      snoozeNote: labels?.snoozeNote ?? "",
    };
  });
