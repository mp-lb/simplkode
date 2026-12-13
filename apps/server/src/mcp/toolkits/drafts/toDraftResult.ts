import {
  draftRef,
  draftTitle,
  type DraftContent,
  type Repo,
} from "@mp-lb/simplkode-app";
import type { DraftResult } from "./DraftResult.ts";

/** Reports a saved draft to its agent, naming its repos by slug. */
export const toDraftResult = (
  draftId: string,
  content: DraftContent,
  repos: ReadonlyArray<Repo>,
): DraftResult => ({
  draftId,
  ref: draftRef(draftId),
  label: draftTitle(content),
  repos: content.repoIds.flatMap(
    (id) => repos.find((repo) => repo.id === id)?.slug ?? [],
  ),
  worktrees: content.worktrees,
  tags: content.tags,
  model: content.model,
  access: content.access,
  pinned: content.pinned,
});
