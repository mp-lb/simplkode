import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import type { DraftContent } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { withoutQuickChatRepos } from "../../../app/quickChats/withoutQuickChatRepos.ts";
import { toProvider } from "../../../sessions/translate/toProvider.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { draftCaller } from "./draftCaller.ts";
import type { DraftResult } from "./DraftResult.ts";
import type { DraftToolDeps } from "./DraftToolDeps.ts";
import { findOwnDraft } from "./findOwnDraft.ts";
import { resolveDraftFields } from "./resolveDraftFields.ts";
import { toDraftResult } from "./toDraftResult.ts";
import type { UpdateDraftInput } from "./UpdateDraftInput.ts";

/**
 * Changes a draft the calling chat created: only the fields given, which
 * join `userSet` so preparation leaves them alone. Everything else,
 * including what the user has changed since, stays as it is.
 */
export const updateDraft = (
  deps: DraftToolDeps,
  scope: McpInvocationScope,
  input: UpdateDraftInput,
): Effect.Effect<DraftResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const caller = yield* draftCaller(scope, "update_draft");
    const { draftId, prompt, ...fields } = input;
    const draft = yield* findOwnDraft(
      deps.stores.drafts,
      caller.sessionId,
      draftId,
    );
    if (
      prompt === undefined &&
      Object.values(fields).every((v) => v === undefined)
    ) {
      return yield* new OrchestratorMcpFailure({
        code: "invalid_request",
        message: "Give at least one field to change.",
      });
    }

    const serverProviders = yield* deps.providerRegistry.getProviders;
    const resolved = yield* resolveDraftFields(deps, fields, {
      callerProviderInstanceId: caller.providerInstanceId,
      serverProviders,
    });

    const {
      id,
      lastLaunchedAt: _lastLaunchedAt,
      madeWorktrees: _madeWorktrees,
      createdBy: _createdBy,
      agentSavedAt: _agentSavedAt,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      ...current
    } = draft;
    const content: DraftContent = withoutQuickChatRepos(
      {
        ...current,
        ...(prompt === undefined ? {} : { text: prompt }),
        ...resolved.content,
        userSet: [...new Set([...current.userSet, ...resolved.userSet])],
      },
      serverProviders.flatMap((provider) => toProvider(provider) ?? []),
    );

    yield* deps.stores.drafts.saveByAgent(id, content, caller.sessionId);
    return toDraftResult(id, content, yield* deps.stores.repos.get);
  });
