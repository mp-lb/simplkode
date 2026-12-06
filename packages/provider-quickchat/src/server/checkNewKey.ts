import {
  ProviderInstanceId,
  ProviderSetupError,
  type ProviderAuthResponse,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import type { ModelApi } from "../api/ModelApi.ts";
import { listModels } from "./listModels.ts";

/** The field the sign-in form asks for the key in. */
export const API_KEY_FIELD = "apiKey";

/**
 * The key a sign-in form was answered with, once listing models with it
 * shows the provider takes it. Fails with words for the user otherwise, so
 * they can try another.
 */
export const checkNewKey = (
  api: ModelApi,
  instanceId: string,
  response: ProviderAuthResponse,
): Effect.Effect<string, ProviderSetupError> => {
  const refused = (detail: string) =>
    new ProviderSetupError({
      instanceId: ProviderInstanceId.make(instanceId),
      operation: "respond",
      detail,
    });

  const key =
    response.type === "credentials"
      ? response.values[API_KEY_FIELD]?.trim()
      : undefined;

  if (key === undefined || key === "")
    return Effect.fail(refused(`Enter your ${api.name} API key.`));
  return listModels(api, key).pipe(
    Effect.as(key),
    Effect.mapError((failure) => refused(failure.message)),
  );
};
