import type { Integration, IntegrationAction, IntegrationOffer } from "@mp-lb/simplkode-app";
import type {
  IntegrationDriver,
  IntegrationStep,
  ProviderState,
} from "@mp-lb/simplkode-integration-core";
import type { Platform } from "@mp-lb/simplkode-system";

const usualLabels: Record<IntegrationAction, string> = {
  install: "Install",
  signIn: "Sign in",
  test: "Test",
  signOut: "Sign out",
};

const usuallyOffered: Record<IntegrationAction, (state: ProviderState) => boolean> = {
  install: (state) => !state.installed,
  signIn: (state) => state.installed && state.signedIn !== true,
  test: (state) => state.installed,
  signOut: (state) => state.installed && state.signedIn === true,
};

/** An integration as the integration center shows it, from its driver and its provider's state. */
export const toIntegration = (
  driver: IntegrationDriver<unknown>,
  state: ProviderState,
  platform: Platform | null,
): Integration => {
  const offer = (
    action: IntegrationAction,
    step: IntegrationStep<unknown> | undefined,
  ): IntegrationOffer | null => {
    // Testing is the engine's, so every platform has it.
    if (action !== "test") {
      if (step === undefined || platform === null || !step.platforms.includes(platform))
        return null;
    }
    const offered = step?.offeredWhen ?? usuallyOffered[action];
    return offered(state) ? { action, label: step?.label ?? usualLabels[action] } : null;
  };
  return {
    id: driver.id,
    kind: driver.kind,
    name: driver.name,
    description: driver.description,
    installed: state.installed,
    version: state.version,
    signedIn: state.signedIn,
    ready: state.ready,
    // Not being installed says it all; the engine's own words for it point
    // at settings simplkode doesn't have.
    message: state.installed ? state.message : null,
    offers: [
      offer("install", driver.install),
      offer("signIn", driver.signIn),
      offer("test", undefined),
      offer("signOut", driver.signOut),
    ].filter((entry) => entry !== null),
  };
};
