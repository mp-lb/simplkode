import type { ServerProvider } from "@mp-lb/simplkode-contracts";
import type { ProviderState } from "@mp-lb/simplkode-integration-core";
import { isProviderReady } from "./isProviderReady.ts";

/** How the integration center sees one of the engine's providers. */
export const toProviderState = (provider: ServerProvider): ProviderState => {
  const ready = isProviderReady(provider);
  return {
    installed: provider.installed,
    version: provider.version ?? null,
    signedIn:
      provider.auth.status === "authenticated"
        ? true
        : provider.auth.status === "unauthenticated"
          ? false
          : null,
    ready,
    message: ready
      ? null
      : (provider.unavailableReason ?? provider.message ?? null),
  };
};
