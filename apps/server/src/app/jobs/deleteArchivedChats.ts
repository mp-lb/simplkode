import type { SessionId } from "@mp-lb/simplkode-sessions";
import type { SessionError } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { DraftsStore } from "../makeDrafts.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { JobOutcome } from "./JobOutcome.ts";
import type { JobProgress } from "./JobProgress.ts";

/**
 * Deletes archived chats one at a time, then their labels and reply drafts
 * all at once. Keeping a deleted chat's labels until the end keeps it
 * archived while the chat list catches up, so it just leaves Archived
 * rather than showing as an unlabelled chat for a moment. A chat unarchived
 * since the job started is kept; one already gone counts as done. Fails
 * with how many it couldn't delete.
 */
export const deleteArchivedChats = (
  deps: {
    readonly labels: SessionLabelsStore;
    readonly drafts: DraftsStore;
    readonly deleteSession: (
      id: SessionId,
    ) => Effect.Effect<void, SessionError>;
  },
  sessionIds: ReadonlyArray<SessionId>,
  report: (progress: JobProgress) => Effect.Effect<void>,
): Effect.Effect<JobOutcome> =>
  Effect.gen(function* () {
    const total = sessionIds.length;
    const failures: Array<string> = [];
    const deleted: Array<SessionId> = [];
    yield* report({ done: 0, total });
    for (const [index, id] of sessionIds.entries()) {
      const labels = (yield* deps.labels.current).find((l) => l.id === id);
      if (labels?.archived !== false) {
        const gone = yield* deps.deleteSession(id).pipe(
          Effect.as(true),
          Effect.catch((error) =>
            error.reason === "not_found"
              ? Effect.succeed(true)
              : Effect.as(
                  Effect.sync(() => failures.push(error.message)),
                  false,
                ),
          ),
        );
        if (gone) deleted.push(id);
      }
      yield* report({ done: index + 1, total });
    }
    yield* deps.labels.forget(deleted);
    yield* deps.drafts.removeReplies(deleted);
    return {
      problems: [],
      error:
        failures.length === 0
          ? null
          : `Couldn't delete ${failures.length} of ${total} chats: ${failures[0]}`,
    };
  });
