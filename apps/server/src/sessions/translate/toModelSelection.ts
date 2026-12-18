import type { ModelChoice } from "@mp-lb/simplkode-sessions";
import type {
  ModelSelection,
  ServerProvider,
} from "@mp-lb/simplkode-contracts";
import { toInstanceId } from "./providerIds.ts";

import * as Effect from "effect/Effect";
import { rejected } from "../rejected.ts";
import { toProvider } from "./toProvider.ts";

/** Accept only settings advertised for this model, including on remote clients. */
export const toModelSelection = (
  providers: Effect.Effect<ReadonlyArray<ServerProvider>>,
  choice: ModelChoice,
) =>
  Effect.gen(function* () {
    const selection: ModelSelection = {
      instanceId: toInstanceId(choice.provider),
      model: choice.model,
    };
    const options = Object.entries(choice.settings ?? {}).map(
      ([id, value]) => ({ id, value }),
    );
    if (!options.length) return selection;
    const provider = (yield* providers).find(
      (item) => item.instanceId === selection.instanceId,
    );
    const model =
      provider &&
      toProvider(provider)?.models.find((item) => item.id === choice.model);
    for (const { id, value } of options) {
      if (
        !model?.settings?.some(
          (setting) =>
            setting.id === id &&
            setting.choices.some((item) => item.value === value),
        )
      )
        return yield* Effect.fail(
          rejected(
            `Unsupported setting for ${choice.model}: ${id}. Choose another value or inherit the provider default.`,
          ),
        );
    }
    return { ...selection, options };
  });
