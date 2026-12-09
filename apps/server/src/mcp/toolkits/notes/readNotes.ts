import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import type { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionLabelsStore } from "../../../app/makeSessionLabels.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { callerSessionId } from "./callerSessionId.ts";
import type { NotesResult } from "./NotesResult.ts";

/** Reads the calling chat's notes. */
export const readNotes = (
  labels: Pick<SessionLabelsStore, "current">,
  scope: McpInvocationScope,
): Effect.Effect<NotesResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const id = yield* callerSessionId(scope, "read_notes");
    const all = yield* labels.current;
    const notes = all.find((label) => label.id === id)?.notes ?? "";
    return { notes, maxLength: NOTES_MAX_LENGTH };
  });
