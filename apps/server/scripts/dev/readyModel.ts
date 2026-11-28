// Simplcode dev tool (not from T3 Code).
import {
  ProviderId,
  type ModelChoice,
  type SessionsClient,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

/**
 * Waits until a provider is ready (they report "not checked yet" first) and
 * picks the given model, or its default.
 */
export const readyModel = (
  client: SessionsClient,
  providerId: string,
  modelId?: string,
) =>
  Effect.gen(function* () {
    const found = yield* client.providers().pipe(
      Stream.map((providers) =>
        providers.find((candidate) => candidate.id === providerId),
      ),
      Stream.tap((candidate) =>
        Effect.sync(() =>
          console.log(
            `${providerId}: ${candidate?.status ?? "missing"} ${candidate?.message ?? ""}`,
          ),
        ),
      ),
      Stream.filter((candidate) => candidate?.status === "ready"),
      Stream.runHead,
      Effect.timeout("150 seconds"),
    );
    if (found._tag === "None" || found.value === undefined)
      return yield* Effect.die(
        new Error(`Provider ${providerId} isn't ready.`),
      );
    const provider = found.value;
    const model =
      modelId ??
      provider.models.find((candidate) => candidate.isDefault)?.id ??
      provider.models[0]!.id;
    console.log(`provider ${provider.id}, model ${model}`);
    return {
      provider: ProviderId.make(provider.id),
      model,
    } satisfies ModelChoice;
  });
