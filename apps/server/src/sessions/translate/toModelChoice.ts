import type { ModelChoice } from "@mp-lb/simplkode-sessions";
import type { ModelSelection } from "@mp-lb/simplkode-contracts";
import { toProviderId } from "./providerIds.ts";

/** Our model choice for one of the engine's model selections. */
export const toModelChoice = (selection: ModelSelection): ModelChoice => ({
  provider: toProviderId(selection.instanceId),
  model: selection.model,
  ...(selection.options?.length
    ? {
        settings: Object.fromEntries(
          selection.options.map(({ id, value }) => [id, value]),
        ),
      }
    : {}),
});
