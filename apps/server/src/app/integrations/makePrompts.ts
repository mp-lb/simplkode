import { randomUUID } from "node:crypto";
import type { IntegrationEvent } from "@mp-lb/simplkode-app";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";

/**
 * Running actions' open prompts, answered by `answerIntegration`. A prompt
 * waits until it's answered or its run ends.
 */
export const makePrompts = () => {
  const open = new Map<string, Map<string, Deferred.Deferred<string>>>();
  return {
    /** Asks the user, through `emit`, and waits for the answer. */
    ask: (
      runId: string,
      prompt: { readonly label: string; readonly secret: boolean },
      emit: (event: IntegrationEvent) => Effect.Effect<void>,
    ) =>
      Effect.gen(function* () {
        const promptId = randomUUID();
        const answer = yield* Deferred.make<string>();
        const prompts = open.get(runId) ?? new Map<string, Deferred.Deferred<string>>();
        open.set(runId, prompts.set(promptId, answer));
        yield* emit({ _tag: "prompt", promptId, ...prompt });
        return yield* Deferred.await(answer).pipe(
          Effect.ensuring(Effect.sync(() => prompts.delete(promptId))),
        );
      }),
    answer: (runId: string, promptId: string, value: string) =>
      Effect.suspend(() => {
        const answer = open.get(runId)?.get(promptId);
        return answer === undefined ? Effect.void : Deferred.succeed(answer, value);
      }),
    /** Forgets a run's prompts once it ends. */
    forget: (runId: string) => Effect.sync(() => open.delete(runId)),
  };
};

export type Prompts = ReturnType<typeof makePrompts>;
