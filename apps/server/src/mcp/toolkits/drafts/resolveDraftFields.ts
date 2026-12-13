import type { DraftContent, DraftField } from "@mp-lb/simplkode-app";
import type {
  OrchestratorMcpFailure,
  ProviderInstanceId,
  ServerProvider,
} from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type { DraftFields } from "./DraftFields.ts";
import type { DraftToolDeps } from "./DraftToolDeps.ts";
import { resolveDraftModel } from "./resolveDraftModel.ts";
import { resolveDraftRepos } from "./resolveDraftRepos.ts";
import { resolveDraftTags } from "./resolveDraftTags.ts";

export interface ResolvedDraftFields {
  /** The draft content the given fields set. */
  readonly content: Partial<DraftContent>;
  /** The given fields preparation must leave alone, in `userSet`'s terms. */
  readonly userSet: ReadonlyArray<DraftField>;
}

/**
 * Validates the draft fields an agent gave (repos, tags and model against
 * what's configured and ready) and turns them into draft content. Fields
 * left out are left out of the result.
 */
export const resolveDraftFields = (
  deps: Pick<DraftToolDeps, "stores">,
  input: DraftFields,
  context: {
    readonly callerProviderInstanceId: ProviderInstanceId;
    readonly serverProviders: ReadonlyArray<ServerProvider>;
  },
): Effect.Effect<ResolvedDraftFields, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const content: { -readonly [K in keyof DraftContent]?: DraftContent[K] } =
      {};
    const userSet: Array<DraftField> = [];

    if (input.title !== undefined) {
      content.title = input.title;
      userSet.push("label");
    }
    if (input.repos !== undefined) {
      const repos = yield* deps.stores.repos.get;
      content.repoIds = (yield* resolveDraftRepos(input.repos, repos)).repoIds;
      userSet.push("repos");
    }
    if (input.worktrees !== undefined) {
      content.worktrees = input.worktrees;
      userSet.push("worktrees");
    }
    if (input.tags !== undefined) {
      const labels = yield* deps.stores.labels.current;
      const pinnedTags = yield* deps.stores.pinnedTags.get;
      const tagsInUse = [
        ...new Set([...pinnedTags, ...labels.flatMap((label) => label.tags)]),
      ];
      content.tags = yield* resolveDraftTags(input.tags, tagsInUse);
      userSet.push("tags");
    }
    if (input.provider !== undefined || input.model !== undefined) {
      content.model = yield* resolveDraftModel({
        provider: input.provider,
        model: input.model,
        callerProviderInstanceId: context.callerProviderInstanceId,
        serverProviders: context.serverProviders,
      });
      userSet.push("model");
    }
    if (input.notes !== undefined) {
      content.notes = input.notes.trim();
      userSet.push("notes");
    }
    if (input.pinned !== undefined) content.pinned = input.pinned;
    if (input.access !== undefined) content.access = input.access;

    return { content, userSet };
  });
