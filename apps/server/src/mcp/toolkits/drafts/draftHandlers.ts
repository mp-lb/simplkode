import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as AppStores from "../../../app/AppStores.ts";
import * as ProviderRegistry from "../../../provider/ProviderRegistry.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { createDraft } from "./createDraft.ts";
import { deleteDraft } from "./deleteDraft.ts";
import { DraftToolkit } from "./DraftToolkit.ts";
import type { DraftToolDeps } from "./DraftToolDeps.ts";
import { updateDraft } from "./updateDraft.ts";

export const draftHandlers = DraftToolkit.toLayer(
  Effect.gen(function* () {
    const deps: DraftToolDeps = {
      stores: yield* AppStores.AppStores,
      providerRegistry: yield* ProviderRegistry.ProviderRegistry,
      digest: yield* Digest.Digest,
      random: yield* SecureRandom.SecureRandom,
    };
    const scope = McpInvocationContext.McpInvocationContext;

    return {
      create_draft: (input) =>
        Effect.flatMap(scope, (scope) => createDraft(deps, scope, input)),
      update_draft: (input) =>
        Effect.flatMap(scope, (scope) => updateDraft(deps, scope, input)),
      delete_draft: (input) =>
        Effect.flatMap(scope, (scope) => deleteDraft(deps, scope, input)),
    };
  }),
);
