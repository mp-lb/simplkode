import type { Model, Provider } from "@mp-lb/simplkode-sessions";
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

function modelSettings(
  model: ServerProvider["models"][number],
): Pick<Model, "settings"> {
  const settings: NonNullable<Model["settings"]>[number][] = [];
  for (const option of model.capabilities?.optionDescriptors ?? []) {
    // Session modes can bypass approvals. Access has its own control.
    if (option.role === "mode") continue;
    const speed = option.id === "serviceTier" || option.id === "fastMode";
    const reasoning =
      option.role === "reasoning" ||
      ["reasoningEffort", "effort"].includes(option.id);
    const choices =
      option.type === "boolean"
        ? [
            { value: true, label: "On" },
            { value: false, label: "Off" },
          ]
        : option.options.map(({ id, label, description }) => ({
            value: id,
            label,
            description,
          }));
    if (!choices.length) continue;
    settings.push({
      id: option.id,
      label: speed ? "Speed" : option.label,
      summary: speed ? "speed" : reasoning ? "reasoning" : undefined,
      inherited:
        option.currentValue ??
        (option.type === "select"
          ? option.options.find((item) => item.isDefault)?.id
          : undefined),
      choices,
    });
  }
  return settings.length ? { settings } : {};
}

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
      ...modelSettings(model),
      name: model.name,
      isDefault: model.isDefault === true,
    })),
    access: access.length > 0 ? access : allAccess,
    skills: toSkills(provider.skills),
    slashCommands: toSlashCommands(provider.slashCommands),
  };
};
