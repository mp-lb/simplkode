import { TextGenerationError } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as TextGenerationOperations from "@mp-lb/simplcode-provider-core/server/textGenerationOperations";
import type { ProviderTextGeneration } from "@mp-lb/simplcode-provider-core/server/textGeneration";
import type { ModelApi } from "../api/ModelApi.ts";
import type { ApiKeyStore } from "./apiKeyStore.ts";
import { collectAnswer } from "./collectAnswer.ts";
import { errorMessage } from "./errorMessage.ts";

const GENERATION_TIMEOUT = "2 minutes";

/** One-off model calls, such as titles: the prompt as one question, its JSON read from the answer. */
export const makeQuickChatTextGeneration = (
  api: ModelApi,
  keys: ApiKeyStore,
): ProviderTextGeneration =>
  TextGenerationOperations.fromRunner(`QuickChat.${api.id}`, (request) =>
    Effect.gen(function* () {
      const failed = (detail: string, cause?: unknown) =>
        new TextGenerationError({
          operation: request.operation,
          detail,
          cause,
        });

      const key = yield* keys.get;
      if (Option.isNone(key))
        return yield* failed(`No ${api.name} API key is saved.`);

      const text = yield* collectAnswer({
        api,
        key: key.value,
        model: request.modelSelection.model,
        turns: [
          { role: "user", text: `${request.prompt}\n\nAnswer with JSON only.` },
        ],
      }).pipe(
        Effect.timeoutOrElse({
          duration: GENERATION_TIMEOUT,
          orElse: () =>
            Effect.fail(new Error(`${api.name} took too long to answer.`)),
        }),
        Effect.mapError((cause) =>
          failed(errorMessage(api.name, cause), cause),
        ),
      );

      return yield* TextGenerationOperations.decodeJsonReply(
        request,
        api.name,
        text,
      );
    }),
  );
