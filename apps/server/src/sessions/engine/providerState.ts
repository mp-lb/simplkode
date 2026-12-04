import type { ServerProvider } from "@mp-lb/simplcode-contracts";
import type { ProviderState } from "@mp-lb/simplcode-integration-core";
import type { ProviderId } from "@mp-lb/simplcode-sessions";
import { toInstanceId } from "../translate/providerIds.ts";
import { toProviderState } from "../translate/toProviderState.ts";

const notInstalled: ProviderState = {
  installed: false,
  version: null,
  signedIn: null,
  ready: false,
  message: "Not installed.",
};

/** How provider `id` stands among the engine's providers, or not installed if it isn't among them. */
export const providerState = (
  providers: ReadonlyArray<ServerProvider>,
  id: ProviderId,
): ProviderState => {
  const provider = providers.find((candidate) => candidate.instanceId === toInstanceId(id));
  return provider === undefined ? notInstalled : toProviderState(provider);
};
