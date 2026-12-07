import { randomUUID } from "node:crypto";
import type { IntegrationAction, IntegrationEvent, IntegrationId } from "@mp-lb/simplkode-app";
import type { IntegrationContext } from "@mp-lb/simplkode-integration-core";
import { ProviderId } from "@mp-lb/simplkode-sessions";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import { integrationDrivers, type IntegrationServices } from "./integrationDrivers.ts";
import type { IntegrationEngine } from "./IntegrationEngine.ts";
import type { Prompts } from "./makePrompts.ts";
import { runAction } from "./runAction.ts";
import { waitForProvider } from "./waitForProvider.ts";

/**
 * Runs one of an integration's actions, reporting as it goes, and checks its
 * provider again afterwards so the integration list shows how it went.
 * Stopping the stream stops the action.
 */
export const runIntegration = (
  deps: { readonly engine: IntegrationEngine; readonly prompts: Prompts },
  id: IntegrationId,
  action: IntegrationAction,
): Stream.Stream<IntegrationEvent, never, IntegrationServices> =>
  Stream.callback<IntegrationEvent, never, IntegrationServices>((queue) => {
    const runId = randomUUID();
    const providerId = ProviderId.make(id);
    const driver = integrationDrivers[id];
    const emit = (event: IntegrationEvent) => Effect.asVoid(Queue.offer(queue, event));
    const ask: IntegrationContext["ask"] = (prompt) => deps.prompts.ask(runId, prompt, emit);
    const check = deps.engine.checkProvider(providerId);
    const context: IntegrationContext = {
      report: emit,
      ask,
      provider: {
        check,
        waitFor: (until, what) => waitForProvider(check, until, what),
        signIn: deps.engine.signInProvider(providerId, `integrations:${runId}`, { report: emit, ask }),
        signOut: deps.engine.signOutProvider(providerId),
      },
    };
    return Effect.gen(function* () {
      yield* emit({ _tag: "started", runId });
      const outcome = yield* runAction(deps.engine, driver, action, context).pipe(
        Effect.map((message): IntegrationEvent => ({ _tag: "done", message })),
        Effect.catch((error) => Effect.succeed<IntegrationEvent>({ _tag: "failed", message: error.message })),
        Effect.catchCause((cause) =>
          Effect.as(
            Effect.logError("An integration action failed", { id, action, cause: Cause.pretty(cause) }),
            { _tag: "failed", message: "Something went wrong. Try again." } satisfies IntegrationEvent,
          ),
        ),
      );
      yield* check;
      yield* emit(outcome);
      yield* Queue.end(queue);
    }).pipe(Effect.ensuring(deps.prompts.forget(runId)));
  });
