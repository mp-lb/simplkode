import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as AppStores from "../../../app/AppStores.ts";
import * as ProviderRegistry from "../../../provider/ProviderRegistry.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { createDraft } from "./createDraft.ts";
import { DraftToolkit } from "./DraftToolkit.ts";

export const draftHandlers = DraftToolkit.toLayer(
  Effect.gen(function* () {
    const stores = yield* AppStores.AppStores;
    const providerRegistry = yield* ProviderRegistry.ProviderRegistry;
    const digest = yield* Digest.Digest;
    const random = yield* SecureRandom.SecureRandom;
    const deps = { stores, providerRegistry, digest, random };

    return {
      create_draft: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* createDraft(deps, scope, input);
        }),
    };
  }),
);
