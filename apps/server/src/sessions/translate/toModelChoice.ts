import type { ModelChoice } from "@mp-lb/simplcode-sessions";
import type { ModelSelection } from "@mp-lb/simplcode-contracts";
import { toProviderId } from "./providerIds.ts";

/** Our model choice for one of the engine's model selections. */
export const toModelChoice = (selection: ModelSelection): ModelChoice => ({
  provider: toProviderId(selection.instanceId),
  model: selection.model,
});
