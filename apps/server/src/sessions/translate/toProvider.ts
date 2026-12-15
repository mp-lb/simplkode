import type { Provider } from "@mp-lb/simplkode-sessions";
import {
  defaultInstanceIdForDriver,
  type ServerProvider,
} from "@mp-lb/simplkode-contracts";
import { isQuickChatDriver } from "@mp-lb/simplkode-provider-quickchat/server";
import { isProviderReady } from "./isProviderReady.ts";
import { toPlanUsage } from "./toPlanUsage.ts";
import { toProviderId } from "./providerIds.ts";
import { runtimeModeToAccess } from "./runtimeModeToAccess.ts";
import { toSkills } from "./toSkills.ts";
import { toSlashCommands } from "./toSlashCommands.ts";

const allAccess: Provider["access"] = ["ask", "edits", "auto", "full"];

/**
 * Our provider for one of the engine's provider instances. Only each driver's
 * default instance is a provider; extra instances are left out (null).
 */
export const toProvider = (provider: ServerProvider): Provider | null => {
  if (provider.instanceId !== defaultInstanceIdForDriver(provider.driver))
    return null;
  const ready = isProviderReady(provider);
  const access = provider.supportedRuntimeModes?.map(runtimeModeToAccess) ?? [];

  return {
    id: toProviderId(provider.instanceId),
    name: provider.displayName ?? provider.driver,
    kind: isQuickChatDriver(provider.driver) ? "quick_chat" : "agent",
    status: ready ? "ready" : "unavailable",
    planUsage: ready ? toPlanUsage(provider) : undefined,
    message: ready
      ? null
      : (provider.unavailableReason ??
        provider.message ??
        (provider.enabled ? "Not installed or signed in." : "Turned off.")),
    models: provider.models.map((model) => ({
      id: model.slug,
      name: model.name,
      isDefault: model.isDefault === true,
    })),
    access: access.length > 0 ? access : allAccess,
    skills: toSkills(provider.skills),
    slashCommands: toSlashCommands(provider.slashCommands),
  };
};
