import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { ModelApi } from "../api/ModelApi.ts";
import type { ApiKeyStore } from "./apiKeyStore.ts";
import type { KeyCheck } from "./KeyCheck.ts";
import { listModels } from "./listModels.ts";

/** Looks at the saved key: none, or what listing models with it found. */
export const checkKey = (
  api: ModelApi,
  keys: ApiKeyStore,
): Effect.Effect<KeyCheck> =>
  Effect.gen(function* () {
    const key = yield* keys.get;
    if (Option.isNone(key)) return { type: "no_key" } as const;
    return yield* listModels(api, key.value).pipe(
      Effect.map((models): KeyCheck => ({ type: "ready", models })),
      Effect.catch((failure) =>
        Effect.succeed<KeyCheck>({ type: "failed", ...failure }),
      ),
    );
  });
