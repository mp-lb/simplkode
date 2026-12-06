import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ServerProvider,
} from "@mp-lb/simplcode-contracts";
import type { KeyCheck } from "./KeyCheck.ts";

/**
 * How a quick chat provider stands, for the engine: always installed (there
 * is nothing to install), signed in once a key is saved, and ready once that
 * key lists models. Quick chats have one access level, since they can't
 * touch anything.
 */
export const toSnapshot = (input: {
  readonly driverKind: string;
  readonly instanceId: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly checkedAt: string;
  readonly check: KeyCheck;
}): ServerProvider => {
  const { check } = input;

  const base = {
    instanceId: ProviderInstanceId.make(input.instanceId),
    driver: ProviderDriverKind.make(input.driverKind),
    displayName: input.name,
    showInteractionModeToggle: false,
    reportsContextWindow: false,
    supportedRuntimeModes: ["full-access" as const],
    supportsConversationRollback: false,
    supportsTextGeneration: true,
    enabled: input.enabled,
    installed: true,
    version: null,
    checkedAt: input.checkedAt,
    slashCommands: [],
    skills: [],
  };

  switch (check.type) {
    case "pending":
      return {
        ...base,
        status: "warning",
        auth: { status: "unknown" },
        message: `Checking the ${input.name} API key.`,
        models: [],
      };
    case "no_key":
      return {
        ...base,
        status: "warning",
        auth: { status: "unauthenticated" },
        message: `Add your ${input.name} API key to use it.`,
        models: [],
      };
    case "ready":
      return {
        ...base,
        status: "ready",
        auth: {
          status: "authenticated",
          type: "apiKey",
          label: "API key",
          canLogout: true,
        },
        models: check.models.map((model, index) => ({
          slug: model.id,
          name: model.name.trim() === "" ? model.id : model.name,
          isCustom: false,
          ...(index === 0 ? { isDefault: true } : {}),
          capabilities: null,
        })),
      };
    case "failed":
      return {
        ...base,
        status: "error",
        auth: check.keyRejected
          ? { status: "unauthenticated" }
          : {
              status: "authenticated",
              type: "apiKey",
              label: "API key",
              canLogout: true,
            },
        message: check.message,
        models: [],
      };
  }
};
