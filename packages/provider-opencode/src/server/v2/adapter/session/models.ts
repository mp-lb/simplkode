import * as Effect from "effect/Effect";
import type { ModelSelection, ProviderThread } from "@mp-lb/simplkode-contracts";
import { modelSelectionsEqual } from "@mp-lb/simplkode-shared/model";
import { modelRef, type ModelRef } from "../models.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";

/** Models: each directory's models, variants and context windows, and the model a turn reports. */
export const makeOpenCode2SessionModels = (ctx: OpenCode2SessionInput & OpenCode2SessionState) => {
  const { clientCell, contextWindows, host, instanceId, modelVariants } = ctx;
  const directoryOf = (cwd: string | null | undefined) => cwd ?? host.paths.cwd;
  const windowOf = (cwd: string | null | undefined, model: string) =>
    contextWindows.get(directoryOf(cwd))?.get(model);
  const listedModelRef = (selection: ModelSelection, cwd: string | null | undefined) =>
    modelRef(selection, modelVariants.get(directoryOf(cwd))?.get(selection.model));

  const withReportedModel = (
    providerThread: ProviderThread,
    model: ModelRef | undefined,
  ): ProviderThread => {
    if (model === undefined) return providerThread;
    const modelSelection: ModelSelection = {
      instanceId,
      model: `${model.providerID}/${model.id}`,
      options: model.variant === undefined ? [] : [{ id: "variant", value: model.variant }],
    };
    if (
      providerThread.nativeMetadata?.modelSelection !== undefined &&
      modelSelectionsEqual(providerThread.nativeMetadata.modelSelection, modelSelection)
    )
      return providerThread;
    return {
      ...providerThread,
      nativeMetadata: { ...providerThread.nativeMetadata, modelSelection },
    };
  };

  const readModels = (directory: string) =>
    Effect.suspend(() => {
      const windows = contextWindows.get(directory) ?? new Map<string, number>();
      contextWindows.set(directory, windows);
      const variants = modelVariants.get(directory) ?? new Map<string, ReadonlySet<string>>();
      modelVariants.set(directory, variants);
      return clientCell.value.model.list({ location: { directory } }).pipe(
        Effect.timeout("5 seconds"),
        Effect.tap((models) =>
          Effect.sync(() => {
            for (const model of models.data) {
              const slug = `${model.providerID}/${model.id}`;
              windows.set(slug, model.limit.input ?? model.limit.context);
              variants.set(slug, new Set(model.variants.map((variant) => variant.id)));
            }
          }),
        ),
        Effect.ignore({ log: true }),
      );
    });
  const readModelsOnce = (cwd: string | null | undefined) =>
    contextWindows.has(directoryOf(cwd)) ? Effect.void : readModels(directoryOf(cwd));
  return { directoryOf, windowOf, listedModelRef, withReportedModel, readModels, readModelsOnce };
};

export type OpenCode2SessionModels = ReturnType<typeof makeOpenCode2SessionModels>;
