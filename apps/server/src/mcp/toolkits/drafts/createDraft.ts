import type { DraftContent, DraftField } from "@mp-lb/simplkode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import type { AppStoresShape } from "../../../app/AppStores.ts";
import type * as ProviderRegistry from "../../../provider/ProviderRegistry.ts";
import {
  type McpInvocationScope,
  requireThreadScope,
} from "../../McpInvocationContext.ts";
import type { CreateDraftInput } from "./CreateDraftInput.ts";
import type { CreateDraftResult } from "./CreateDraftResult.ts";
import { draftIdForRequest } from "./draftIdForRequest.ts";
import { resolveDraftModel } from "./resolveDraftModel.ts";
import { resolveDraftRepos } from "./resolveDraftRepos.ts";
import { resolveDraftTags } from "./resolveDraftTags.ts";
import { toProvider } from "../../../sessions/translate/toProvider.ts";
import { withoutQuickChatRepos } from "../../../app/quickChats/withoutQuickChatRepos.ts";

export interface CreateDraftDeps {
  readonly stores: Pick<
    AppStoresShape,
    "drafts" | "repos" | "labels" | "pinnedTags"
  >;
  readonly providerRegistry: Pick<
    ProviderRegistry.ProviderRegistry["Service"],
    "getProviders"
  >;
  readonly digest: Digest.Digest["Service"];
  readonly random: SecureRandom.SecureRandom["Service"];
}

/**
 * Creates (or idempotently updates when `clientRequestId` is reused) a new-chat
 * draft in the app layer's live `DraftsStore`. Fields the agent supplies are
 * recorded in `userSet` so preparation leaves them alone; omitted fields stay
 * unset for preparation to pick when the user opens the draft.
 */
export const createDraft = (
  deps: CreateDraftDeps,
  scope: McpInvocationScope,
  input: CreateDraftInput,
): Effect.Effect<CreateDraftResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    if (!scope.capabilities.has("orchestration")) {
      return yield* new OrchestratorMcpFailure({
        code: "capability_denied",
        message:
          "This MCP credential does not grant orchestration capabilities.",
      });
    }
    const threadScope = yield* requireThreadScope(scope, "create_draft");

    const repos = yield* deps.stores.repos.get;
    const labels = yield* deps.stores.labels.current;
    const pinnedTags = yield* deps.stores.pinnedTags.get;
    const tagsInUse = [
      ...new Set([...pinnedTags, ...labels.flatMap((label) => label.tags)]),
    ];

    const resolvedRepos = yield* resolveDraftRepos(input.repos, repos);
    const resolvedTags = yield* resolveDraftTags(input.tags, tagsInUse);

    const serverProviders = yield* deps.providerRegistry.getProviders;

    const resolvedModel =
      input.provider === undefined && input.model === undefined
        ? null
        : yield* resolveDraftModel({
            provider: input.provider,
            model: input.model,
            callerProviderInstanceId: threadScope.thread.providerInstanceId,
            serverProviders,
          });

    const userSet: Array<DraftField> = [];
    if (input.title !== undefined) userSet.push("label");
    if (input.repos !== undefined) userSet.push("repos");
    if (input.worktrees !== undefined) userSet.push("worktrees");
    if (input.tags !== undefined) userSet.push("tags");
    if (resolvedModel !== null) userSet.push("model");
    if (input.notes !== undefined) userSet.push("notes");

    const draftId = yield* draftIdForRequest(
      scope.requestNamespace,
      input.clientRequestId,
    ).pipe(
      Effect.provideService(Digest.Digest, deps.digest),
      Effect.provideService(SecureRandom.SecureRandom, deps.random),
    );

    // A quick chat has no repos, whatever it was given.
    const content: DraftContent = withoutQuickChatRepos(
      {
        sessionId: null,
        title: input.title ?? null,
        text: input.prompt,
        attachments: [],
        model: resolvedModel,
        access: input.access ?? null,
        tags: resolvedTags,
        notes: input.notes?.trim() ?? "",
        pinned: input.pinned ?? false,
        repoIds: resolvedRepos.repoIds,
        worktrees: input.worktrees ?? false,
        userSet,
        schedule: null,
      },
      serverProviders.flatMap((provider) => toProvider(provider) ?? []),
    );

    yield* deps.stores.drafts.save(draftId, content);

    return {
      draftId,
      title: content.title,
      repos: content.repoIds.length > 0 ? resolvedRepos.slugs : [],
      worktrees: content.worktrees,
      tags: content.tags,
      model: content.model,
      access: content.access,
      pinned: content.pinned,
    } satisfies CreateDraftResult;
  });
