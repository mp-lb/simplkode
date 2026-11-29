import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import {
  collectSessionConfigOptionValues,
  findModelConfigOption,
  findSessionConfigOption,
} from "../runtimeModel.ts";
import {
  configOptionCurrentValueMatches,
  formatConfigOptionValue,
  sessionConfigOptionsFromSetup,
} from "./configOptions.ts";
import type { AcpRuntimeState } from "./runtimeState.ts";
import type { AcpRuntimeRequests } from "./requests.ts";
import type { AcpRuntimeClient } from "./client.ts";

/** The session's config options and mode: validating, updating and setting them. */
export const makeAcpRuntimeConfiguration = (ctx: AcpRuntimeState & AcpRuntimeRequests & AcpRuntimeClient) => {
  const {
    acp,
    configOptionUpdates,
    configOptionsRef,
    ensureConnected,
    eventQueue,
    modeStateRef,
    options,
    runLoggedSessionWrite,
    startStateRef,
  } = ctx;
  const getStartedState = Effect.gen(function* () {
    yield* ensureConnected;
    const state = yield* Ref.get(startStateRef);
    if (state._tag === "Started") {
      return state.result;
    }
    return yield* new EffectAcpErrors.AcpTransportError({
      detail: "ACP session runtime has not been started",
      cause: "ACP session runtime has not been started",
    });
  });

  const validateConfigOptionValue = Effect.fn("AcpSessionRuntime.validateConfigOptionValue")(
    function* (
      configId: string,
      value: string | boolean,
      allowUnlistedValue: boolean,
    ): Effect.fn.Return<void, EffectAcpErrors.AcpError> {
      const configOptions = yield* SubscriptionRef.get(configOptionsRef);
      const configOption = findSessionConfigOption(configOptions, configId);
      if (!configOption) {
        return;
      }
      if (configOption.type === "boolean") {
        if (typeof value === "boolean") {
          return;
        }
        return yield* new EffectAcpErrors.AcpRequestError({
          code: -32602,
          errorMessage: `Invalid value ${formatConfigOptionValue(value)} for session config option "${configOption.id}": expected boolean`,
          data: {
            configId: configOption.id,
            expectedType: "boolean",
            receivedValue: value,
          },
        });
      }
      if (typeof value !== "string") {
        return yield* new EffectAcpErrors.AcpRequestError({
          code: -32602,
          errorMessage: `Invalid value ${formatConfigOptionValue(value)} for session config option "${configOption.id}": expected string`,
          data: {
            configId: configOption.id,
            expectedType: "string",
            receivedValue: value,
          },
        });
      }
      const allowedValues = collectSessionConfigOptionValues(configOption);
      if (allowUnlistedValue || allowedValues.includes(value)) {
        return;
      }
      if (
        configOption === findModelConfigOption(configOptions) &&
        options.customModels?.includes(value)
      ) {
        return;
      }
      return yield* new EffectAcpErrors.AcpRequestError({
        code: -32602,
        errorMessage: `Invalid value ${formatConfigOptionValue(value)} for session config option "${configOption.id}": expected one of ${allowedValues.join(", ")}`,
        data: {
          configId: configOption.id,
          allowedValues,
          receivedValue: value,
        },
      });
    },
  );

  const updateConfigOptions = Effect.fn("AcpSessionRuntime.updateConfigOptions")(function* (
    response:
      | EffectAcpSchema.SetSessionConfigOptionResponse
      | EffectAcpSchema.ForkSessionResponse
      | EffectAcpSchema.LoadSessionResponse
      | EffectAcpSchema.NewSessionResponse
      | EffectAcpSchema.ResumeSessionResponse,
  ) {
    const configOptions = sessionConfigOptionsFromSetup(response);
    yield* SubscriptionRef.set(configOptionsRef, configOptions);
    yield* Queue.offer(eventQueue, {
      _tag: "ConfigOptionsUpdated",
      configOptions,
      rawPayload: response,
    });
  });

  const updateCurrentModeId = (modeId: string): Effect.Effect<void> =>
    Ref.update(modeStateRef, (current) =>
      current ? { ...current, currentModeId: modeId } : current,
    );

  const setConfigOption = (
    configId: string,
    value: string | boolean,
    options?: {
      readonly allowUnlistedValue?: boolean;
      readonly resendCurrentValue?: boolean;
    },
  ): Effect.Effect<EffectAcpSchema.SetSessionConfigOptionResponse, EffectAcpErrors.AcpError> =>
    validateConfigOptionValue(configId, value, options?.allowUnlistedValue === true).pipe(
      Effect.andThen(getStartedState),
      Effect.flatMap((started) =>
        SubscriptionRef.get(configOptionsRef).pipe(
          Effect.flatMap((configOptions) => {
            const existing = findSessionConfigOption(configOptions, configId);
            if (
              existing &&
              options?.resendCurrentValue !== true &&
              configOptionCurrentValueMatches(existing, value)
            ) {
              return Effect.succeed({
                configOptions,
              } satisfies EffectAcpSchema.SetSessionConfigOptionResponse);
            }
            const requestPayload =
              typeof value === "boolean"
                ? ({
                    sessionId: started.sessionId,
                    configId,
                    type: "boolean",
                    value,
                  } satisfies EffectAcpSchema.SetSessionConfigOptionRequest)
                : ({
                    sessionId: started.sessionId,
                    configId,
                    value: String(value),
                  } satisfies EffectAcpSchema.SetSessionConfigOptionRequest);
            // An update the agent pushed while the write was in flight is
            // newer than its result: Kiro 2.32 answers a `model` write
            // without `model`, then advertises it, and that update can be
            // handled before this fiber resumes. The result then stays out.
            return Ref.get(configOptionUpdates).pipe(
              Effect.flatMap((updatesBefore) =>
                runLoggedSessionWrite(
                  "session/set_config_option",
                  requestPayload,
                  acp.agent.setSessionConfigOption(requestPayload),
                ).pipe(
                  Effect.tap((response) =>
                    Ref.get(configOptionUpdates).pipe(
                      Effect.flatMap((updatesNow) =>
                        updatesNow === updatesBefore ? updateConfigOptions(response) : Effect.void,
                      ),
                    ),
                  ),
                ),
              ),
            );
          }),
        ),
      ),
    );
  return {
    getStartedState,
    validateConfigOptionValue,
    updateConfigOptions,
    updateCurrentModeId,
    setConfigOption,
  };
};

export type AcpRuntimeConfiguration = ReturnType<typeof makeAcpRuntimeConfiguration>;
