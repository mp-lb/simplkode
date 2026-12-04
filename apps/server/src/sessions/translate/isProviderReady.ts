import type { ServerProvider } from "@mp-lb/simplcode-contracts";

/** Whether the engine can start sessions with this provider now. */
export const isProviderReady = (provider: ServerProvider) =>
  provider.enabled &&
  provider.installed &&
  (provider.status === "ready" ||
    provider.modelsRetained === true ||
    (provider.status === "warning" &&
      provider.auth.status === "authenticated" &&
      provider.models.length > 0));
