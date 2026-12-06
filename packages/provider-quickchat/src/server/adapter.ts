import {
  ProviderDriverKind,
  ProviderInstanceId,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ModelApi } from "../api/ModelApi.ts";
import type { ApiKeyStore } from "./apiKeyStore.ts";
import { QuickChatCapabilities } from "./adapter/capabilities.ts";
import { openQuickChatSession } from "./adapter/openQuickChatSession.ts";

/** The adapter the engine runs a quick chat provider's turns through. */
export const makeQuickChatAdapter = (input: {
  readonly api: ModelApi;
  readonly instanceId: string;
  readonly keys: ApiKeyStore;
  readonly defaultCwd: string;
}): ProviderAdapter.ProviderAdapter["Service"] => ({
  instanceId: ProviderInstanceId.make(input.instanceId),
  driver: ProviderDriverKind.make(input.api.id),
  getCapabilities: () => Effect.succeed(QuickChatCapabilities),
  // Each turn names its model, so a new pick applies to the next one.
  planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" }),
  openSession: (session) => openQuickChatSession({ ...input, session }),
});
