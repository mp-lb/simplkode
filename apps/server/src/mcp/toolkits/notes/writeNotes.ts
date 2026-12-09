import { limitNotes, NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import type { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { SessionLabelsStore } from "../../../app/makeSessionLabels.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { callerSessionId } from "./callerSessionId.ts";
import type { NotesResult } from "./NotesResult.ts";
import type { WriteNotesInput } from "./WriteNotesInput.ts";

/** Replaces the calling chat's notes; the user sees them change at once. */
export const writeNotes = (
  labels: Pick<SessionLabelsStore, "setNotes">,
  scope: McpInvocationScope,
  input: WriteNotesInput,
): Effect.Effect<NotesResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const id = yield* callerSessionId(scope, "write_notes");
    yield* labels.setNotes(id, input.notes);
    return { notes: limitNotes(input.notes), maxLength: NOTES_MAX_LENGTH };
  });
