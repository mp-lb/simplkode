import type { IntegrationId } from "@mp-lb/simplkode-app";
import type { IntegrationDriver } from "@mp-lb/simplkode-integration-core";
import * as Effect from "effect/Effect";
import type { ModelApi } from "../api/ModelApi.ts";

const everywhere = ["macos", "linux", "windows"] as const;

/**
 * A quick chat provider's integration. There's nothing to install: signing
 * in is the engine's sign-in, which asks for the API key (a secret field),
 * checks it by listing models and saves it; signing out removes it. Testing
 * lists the models again.
 */
export const makeQuickChatIntegration = (
  id: IntegrationId,
  api: ModelApi,
): IntegrationDriver => ({
  id,
  kind: "quick_chat",
  name: api.name,
  description: api.description,
  signIn: {
    platforms: everywhere,
    label: "Add API key",
    run: (context) =>
      Effect.as(context.provider.signIn, `Saved your ${api.name} API key.`),
  },
  signOut: {
    platforms: everywhere,
    label: "Remove API key",
    run: (context) =>
      Effect.as(context.provider.signOut, `Removed your ${api.name} API key.`),
  },
});
