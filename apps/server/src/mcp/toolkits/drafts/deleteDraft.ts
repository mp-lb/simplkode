import { draftRef, draftTitle } from "@mp-lb/simplkode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import type { DeleteDraftInput } from "./DeleteDraftInput.ts";
import type { DeleteDraftResult } from "./DeleteDraftResult.ts";
import { draftCaller } from "./draftCaller.ts";
import type { DraftToolDeps } from "./DraftToolDeps.ts";
import { findOwnDraft } from "./findOwnDraft.ts";

/**
 * Deletes a draft the calling chat created. One still holding worktrees
 * from a launch that didn't finish is left to the user, whose delete in
 * the app cleans them up.
 */
export const deleteDraft = (
  deps: Pick<DraftToolDeps, "stores">,
  scope: McpInvocationScope,
  input: DeleteDraftInput,
): Effect.Effect<DeleteDraftResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const caller = yield* draftCaller(scope, "delete_draft");
    const draft = yield* findOwnDraft(
      deps.stores.drafts,
      caller.sessionId,
      input.draftId,
    );
    const ref = draftRef(draft.id);
    const label = draftTitle(draft);
    if (draft.madeWorktrees.length > 0) {
      return yield* new OrchestratorMcpFailure({
        code: "invalid_request",
        message: `Draft ${ref} ("${label}") holds worktrees from a launch that didn't finish. Ask the user to delete it in the app, which cleans them up.`,
      });
    }
    yield* deps.stores.drafts.remove(draft.id);
    return { draftId: draft.id, ref, label };
  });
