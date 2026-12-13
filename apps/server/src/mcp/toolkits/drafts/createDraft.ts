import type { DraftContent } from "@mp-lb/simplkode-app";
import type { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import { withoutQuickChatRepos } from "../../../app/quickChats/withoutQuickChatRepos.ts";
import { toProvider } from "../../../sessions/translate/toProvider.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { blankDraft } from "./blankDraft.ts";
import type { CreateDraftInput } from "./CreateDraftInput.ts";
import { draftCaller } from "./draftCaller.ts";
import { draftIdForRequest } from "./draftIdForRequest.ts";
import type { DraftResult } from "./DraftResult.ts";
import type { DraftToolDeps } from "./DraftToolDeps.ts";
import { resolveDraftFields } from "./resolveDraftFields.ts";
import { toDraftResult } from "./toDraftResult.ts";

/**
 * Creates (or idempotently updates when `clientRequestId` is reused) a new-chat
 * draft in the app layer's live `DraftsStore`, recording the calling chat as
 * its creator. Fields the agent supplies are recorded in `userSet` so
 * preparation leaves them alone; omitted fields stay unset for preparation to
 * pick when the user opens the draft.
 */
export const createDraft = (
  deps: DraftToolDeps,
  scope: McpInvocationScope,
  input: CreateDraftInput,
): Effect.Effect<DraftResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const caller = yield* draftCaller(scope, "create_draft");
    const serverProviders = yield* deps.providerRegistry.getProviders;
    const resolved = yield* resolveDraftFields(deps, input, {
      callerProviderInstanceId: caller.providerInstanceId,
      serverProviders,
    });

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
        ...blankDraft(input.prompt),
        ...resolved.content,
        userSet: resolved.userSet,
      },
      serverProviders.flatMap((provider) => toProvider(provider) ?? []),
    );

    yield* deps.stores.drafts.saveByAgent(draftId, content, caller.sessionId);
    return toDraftResult(draftId, content, yield* deps.stores.repos.get);
  });
