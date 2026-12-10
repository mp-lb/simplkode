import { draftTitle } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import type { WorktreeCleanup } from "../cleanup/makeWorktreeCleanup.ts";
import type { DraftsStore } from "../makeDrafts.ts";

/**
 * Deletes a draft, handing any worktrees it held to a cleanup job, as an
 * archived chat's are. The job holds them before the draft goes.
 */
export const deleteDraft = (
  deps: { readonly drafts: DraftsStore; readonly cleanup: WorktreeCleanup },
  id: string,
) =>
  Effect.gen(function* () {
    const draft = yield* deps.drafts.find(id);
    if (draft && draft.madeWorktrees.length > 0)
      yield* deps.cleanup.startForDraft(
        { id, title: draftTitle(draft) },
        draft.madeWorktrees,
      );
    yield* deps.drafts.remove(id);
  });
