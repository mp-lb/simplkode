import type { IntegrationAction } from "@mp-lb/simplkode-app";
import {
  IntegrationFailed,
  type IntegrationContext,
  type IntegrationDriver,
} from "@mp-lb/simplkode-integration-core";
import { ProviderId } from "@mp-lb/simplkode-sessions";
import { currentPlatform } from "@mp-lb/simplkode-system";
import * as Effect from "effect/Effect";
import type { IntegrationEngine } from "./IntegrationEngine.ts";

/**
 * Does one of an integration's actions and says how it went. Testing is the
 * engine's; the others are the driver's steps, on the platforms they support.
 */
export const runAction = <R>(
  engine: IntegrationEngine,
  driver: IntegrationDriver<R>,
  action: IntegrationAction,
  context: IntegrationContext,
): Effect.Effect<string, IntegrationFailed, R> => {
  if (action === "test")
    return Effect.gen(function* () {
      yield* context.report({ _tag: "progress", text: `Testing ${driver.name}…` });
      const state = yield* engine.testProvider(ProviderId.make(driver.id));
      if (!state.ready)
        return yield* new IntegrationFailed({
          message: state.message ?? `${driver.name} isn't ready yet.`,
        });
      return `${driver.name} is ready${state.version ? ` (version ${state.version})` : ""}.`;
    });
  const step = driver[action];
  const platform = currentPlatform();
  if (step === undefined || platform === null || !step.platforms.includes(platform))
    return Effect.fail(
      new IntegrationFailed({ message: `simplkode can't do that for ${driver.name} on this computer yet.` }),
    );
  return step.run(context);
};
