import * as Effect from "effect/Effect";
import type { ApiModel } from "../api/ApiModel.ts";
import { KeyRejected } from "../api/KeyRejected.ts";
import type { ModelApi } from "../api/ModelApi.ts";
import { errorMessage } from "./errorMessage.ts";

/** Why a model list couldn't be read: the key was turned down, or something else went wrong. */
export type ListModelsFailure = {
  readonly keyRejected: boolean;
  readonly message: string;
};

/** Lists the models `key` can ask, which is also how a key is checked. */
export const listModels = (
  api: ModelApi,
  key: string,
): Effect.Effect<ReadonlyArray<ApiModel>, ListModelsFailure> =>
  Effect.tryPromise({
    try: (signal) => api.listModels(key, signal),
    catch: (error): ListModelsFailure => ({
      keyRejected: error instanceof KeyRejected,
      message: errorMessage(api.name, error),
    }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: "30 seconds",
      orElse: () =>
        Effect.fail<ListModelsFailure>({
          keyRejected: false,
          message: `${api.name} took too long to list its models. Try again.`,
        }),
    }),
  );
