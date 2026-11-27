import { ProviderId } from "@mp-lb/simplcode-sessions";
import { ProviderInstanceId } from "@mp-lb/simplcode-contracts";

// Each provider is the engine's default instance of a driver, whose id is the
// driver's kind; only the kinds whose names read badly are renamed.
const renamed: Record<string, string> = { claudeAgent: "claude" };
const reversed = Object.fromEntries(
  Object.entries(renamed).map(([from, to]) => [to, from]),
);

/** Our provider id for one of the engine's provider instances. */
export const toProviderId = (instanceId: string): ProviderId =>
  ProviderId.make(renamed[instanceId] ?? instanceId);

/** The engine's provider instance for one of our provider ids. */
export const toInstanceId = (providerId: ProviderId): ProviderInstanceId =>
  ProviderInstanceId.make(reversed[providerId] ?? providerId);
