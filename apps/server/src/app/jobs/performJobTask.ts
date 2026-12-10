import type { JobTask } from "@mp-lb/simplkode-app";
import type { SessionError, SessionId } from "@mp-lb/simplkode-sessions";
import type * as Effect from "effect/Effect";
import { cleanUpDraftWorktrees } from "../cleanup/cleanUpDraftWorktrees.ts";
import { cleanUpSessionWorktrees } from "../cleanup/cleanUpSessionWorktrees.ts";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { DraftsStore } from "../makeDrafts.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { ReposStore } from "../repos/makeRepos.ts";
import { deleteArchivedChats } from "./deleteArchivedChats.ts";
import type { PerformTask } from "./makeJobRunner.ts";

/** Does each kind of job's task. */
export const performJobTask =
  (deps: {
    readonly labels: SessionLabelsStore;
    readonly drafts: DraftsStore;
    readonly repos: ReposStore;
    readonly settings: AppSettingsStore;
    readonly deleteSession: (
      id: SessionId,
    ) => Effect.Effect<void, SessionError>;
  }): PerformTask =>
  (task: JobTask, report) => {
    switch (task.type) {
      case "clean_up_worktrees":
        return cleanUpSessionWorktrees(deps, task);
      case "clean_up_draft_worktrees":
        return cleanUpDraftWorktrees(deps, task);
      case "delete_archived_chats":
        return deleteArchivedChats(deps, task.sessionIds, report);
    }
  };
