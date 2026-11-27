import type { ModelChoice } from "@mp-lb/simplcode-sessions";
import type { ModelSelection } from "@mp-lb/simplcode-contracts";
import { toInstanceId } from "./providerIds.ts";

/** The engine's model selection for one of our model choices. */
export const toModelSelection = (choice: ModelChoice): ModelSelection => ({
  instanceId: toInstanceId(choice.provider),
  model: choice.model,
});
