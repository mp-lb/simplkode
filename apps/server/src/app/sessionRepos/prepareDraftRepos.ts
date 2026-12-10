import {
  draftTitle,
  type RepoId,
  type SessionRepo,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { WorktreeCleanup } from "../cleanup/makeWorktreeCleanup.ts";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { DraftsStore } from "../makeDrafts.ts";
import type { ResolvedReposStore } from "../repos/makeResolvedRepos.ts";
import { prepareSessionRepos } from "./prepareSessionRepos.ts";

/**
 * Gets a draft's repos ready for the session it starts (see
 * `prepareSessionRepos`), with the draft holding each worktree as it's
 * made. Held worktrees the launch won't use are cleaned up, and so is one
 * made after the draft was deleted, since nothing holds it.
 */
export const prepareDraftRepos = (
  deps: {
    readonly drafts: DraftsStore;
    readonly resolvedRepos: ResolvedReposStore;
    readonly settings: AppSettingsStore;
    readonly cleanup: WorktreeCleanup;
  },
  input: {
    readonly draftId: string;
    readonly repoIds: ReadonlyArray<RepoId>;
    readonly worktrees: boolean;
  },
) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const repos = yield* deps.resolvedRepos.refresh(input.repoIds);
      const { worktreesFolder, integrations } = yield* deps.settings.get;
      const draft = yield* deps.drafts.find(input.draftId);
      const owner = {
        id: input.draftId,
        title: draftTitle(draft ?? { title: null, text: "" }),
      };
      const cleanUp = (worktrees: ReadonlyArray<SessionRepo>) =>
        deps.cleanup.startForDraft(owner, worktrees);

      return prepareSessionRepos({
        repos,
        repoIds: input.repoIds,
        // Worktrees are Git's: with the integration off, a hidden choice
        // (say, the organizer's) never makes one.
        worktrees: input.worktrees && integrations.git,
        worktreesFolder,
        held: draft?.madeWorktrees ?? [],
        onMade: (made) =>
          Effect.gen(function* () {
            const held = yield* deps.drafts.holdWorktree(input.draftId, made);
            if (!held) yield* cleanUp([made]);
          }),
        // The job holds them before the draft lets go.
        onUnused: (unused) =>
          Effect.andThen(
            cleanUp(unused),
            deps.drafts.releaseWorktrees(
              input.draftId,
              unused.flatMap((repo) => repo.worktree ?? []),
            ),
          ),
      });
    }),
  );
