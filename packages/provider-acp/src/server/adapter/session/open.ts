import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as EffectAcpErrors from "@mp-lb/simplkode-effect-acp/errors";
import type * as AcpSessionRuntime from "../../AcpSessionRuntime.ts";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import {
  isRuntimeModeAbove,
  type ModelSelection,
  type ProviderSession,
  type ThreadId,
} from "@mp-lb/simplkode-contracts";
import { findModelConfigOption } from "../../runtimeModel.ts";
import {
  ACP_EMPTY_OPTION_VALUE,
  ACP_SESSION_MODE_OPTION_ID,
  flattenSelectChoices,
} from "../../sessionConfig.ts";
import { acpThreadEnvironment } from "../threads.ts";
import {
  acpSupportsImagePrompts,
  canSwitchModelInSession,
  negotiatedCapabilities,
} from "../capabilities.ts";
import { AcpModelSelectionError } from "../errors.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionTerminals } from "./terminals.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionConfiguration } from "./configuration.ts";
import type { AcpSessionEvents } from "./events.ts";
import type { AcpSessionRuntimeProcess } from "./runtimeProcess.ts";

/**
 * Opening the session: starting the runtime, loading or creating the native session and
 * configuring it.
 */
export const makeAcpSessionOpen = Effect.fnUntraced(function* (
  ctx: AcpSessionInput
    & AcpSessionIds
    & AcpSessionTerminals
    & AcpSessionState
    & AcpSessionConfiguration
    & AcpSessionEvents
    & AcpSessionRuntimeProcess,
) {
  const {
    activeInteractionMode,
    activeSelection,
    activeSessionId,
    activeSessionSetup,
    configuredModes,
    configuredRuntimeMode,
    driver,
    emitProviderEvent,
    flavor,
    initialSessionActivationFailure,
    input,
    itemIdentityVersionCell,
    lateSessionSetup,
    loadingSessionId,
    options,
    prepareClaimableTerminalEnvironment,
    prepareTerminalEnvironment,
    publishSessionConfiguration,
    readCapabilities,
    readModes,
    refreshModelSwitchCapabilityCell,
    rememberTerminalEnvironment,
    reportStartupPhaseCell,
    runtimeCell,
    runtimeRestartRequired,
    setActiveSessionSetup,
    startAcpRuntime,
  } = ctx;
  // Read before the session exists: its own config updates replace what the client showed.
  const unsetOptionDefaults = yield* flavor.unsetOptionDefaults ?? Effect.succeed([]);
  const initialStart = yield* Effect.result(
    startAcpRuntime(input.threadId, input.initialNativeThreadId),
  );
  const started = Result.isSuccess(initialStart)
    ? initialStart.success
    : yield* Effect.gen(function* () {
        const failedMethod =
          "method" in initialStart.failure ? initialStart.failure.method : undefined;
        if (
          input.initialNativeThreadId === undefined ||
          (failedMethod !== "session/load" && failedMethod !== "session/resume")
        ) {
          return yield* initialStart.failure;
        }
        yield* Ref.set(initialSessionActivationFailure, {
          sessionId: input.initialNativeThreadId,
          error: initialStart.failure,
        });
        itemIdentityVersionCell.value = 2;
        yield* Ref.set(runtimeRestartRequired, false);
        prepareClaimableTerminalEnvironment(acpThreadEnvironment(input.threadId));
        return yield* startAcpRuntime(input.threadId);
      });
  yield* Ref.set(activeSessionId, started.sessionId);
  yield* Ref.set(loadingSessionId, null);
  yield* setActiveSessionSetup(started);
  rememberTerminalEnvironment(started.sessionId, acpThreadEnvironment(input.threadId));
  yield* runtimeCell.value.drainEvents;
  const steersWithPrompt = flavor.steersWithPrompt?.(started.initializeResult) === true;
  const capabilities = negotiatedCapabilities(
    yield* readCapabilities,
    started,
    flavor.modelOptionArrivesLate === true,
    steersWithPrompt,
  );
  const canLoadSession = started.initializeResult.agentCapabilities?.loadSession === true;
  const canResumeSession =
    started.initializeResult.agentCapabilities?.sessionCapabilities?.resume != null;
  const supportsImagePrompts = acpSupportsImagePrompts({
    flavorSupportsImagePrompts: flavor.supportsImagePrompts,
    negotiatedImage:
      started.initializeResult.agentCapabilities?.promptCapabilities?.image === true,
  });

  const activateSession = Effect.fnUntraced(function* (
    sessionId: string,
    threadId: ThreadId | null,
  ) {
    const initialFailure = yield* Ref.modify(initialSessionActivationFailure, (failure) =>
      failure?.sessionId === sessionId ? [failure.error, null] : [undefined, failure],
    );
    if (initialFailure !== undefined) {
      return yield* initialFailure;
    }
    prepareTerminalEnvironment(acpThreadEnvironment(threadId), sessionId);
    yield* Ref.set(loadingSessionId, sessionId);
    const activated = yield* Effect.gen(function* () {
      if (!canLoadSession && !canResumeSession) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver,
          detail: `ACP driver cannot load or resume session ${sessionId}`,
        });
      }
      yield* reportStartupPhaseCell.value("resume");
      return canLoadSession
        ? yield* runtimeCell.value.loadSession(sessionId)
        : yield* runtimeCell.value.resumeSession(sessionId);
    }).pipe(
      Effect.onError(() => Ref.set(loadingSessionId, null)),
      Effect.ensuring(Effect.suspend(() => reportStartupPhaseCell.value(undefined))),
    );
    rememberTerminalEnvironment(activated.sessionId, acpThreadEnvironment(threadId));
    return activated;
  });

  const validateModelSelection = Effect.fn("AcpAdapter.validateModelSelection")(function* (
    modelSelection: ModelSelection,
  ) {
    const model = flavor.resolveModelId?.(modelSelection) ?? modelSelection.model;
    if (
      flavor.applyModelSelection !== undefined ||
      model.length === 0 ||
      model === "default" ||
      model === "auto" ||
      flavor.customModels?.includes(model) === true
    )
      return;
    const option = findModelConfigOption(yield* runtimeCell.value.getConfigOptions);
    const models = (yield* Ref.get(activeSessionSetup))?.sessionSetupResult.models;
    const available =
      option?.type === "select"
        ? flattenSelectChoices(option.options).some((choice) => choice.value === model)
        : models?.availableModels.some((choice) => choice.modelId === model);
    if (available === false) {
      return yield* new AcpModelSelectionError({
        model: modelSelection.model,
        cause: EffectAcpErrors.AcpRequestError.invalidParams(
          "The requested model is not available in this session.",
        ),
      });
    }
  });

  const configureSession = Effect.fnUntraced(function* (
    startResult: AcpSessionRuntime.AcpSessionRuntimeStartResult,
    modelSelection: ModelSelection,
    runtimePolicy: ProviderAdapter.ProviderAdapterRuntimePolicy,
    unsetOptionDefaults: NonNullable<ModelSelection["options"]> = [],
  ) {
    yield* Ref.set(activeSelection, null);
    yield* validateModelSelection(modelSelection);
    const requestedModel = flavor.resolveModelId?.(modelSelection) ?? modelSelection.model;
    // Invalid params is the agent refusing the value, and the runtime
    // raises the same code when the session's model option does not offer
    // it. Other failures, such as sign-in or a lost connection, keep their
    // own error.
    const rejectedModel = (error: EffectAcpErrors.AcpError) =>
      error._tag === "AcpRequestError" && error.code === -32602
        ? new AcpModelSelectionError({ model: modelSelection.model, cause: error })
        : error;
    let appliedModel: string | undefined;
    if (flavor.applyModelSelection !== undefined) {
      appliedModel = yield* flavor
        .applyModelSelection({
          runtime: runtimeCell.value,
          startResult,
          modelSelection,
        })
        .pipe(Effect.mapError(rejectedModel));
    } else if (requestedModel.length > 0) {
      // Stored catalog choices can expire; explicitly configured custom IDs
      // are validated by the agent instead.
      const isCustomModel = flavor.customModels?.includes(requestedModel) === true;
      const modelOption = findModelConfigOption(yield* runtimeCell.value.getConfigOptions);
      const modelState = startResult.sessionSetupResult.models;
      if (modelOption?.type === "select") {
        if (
          isCustomModel ||
          flattenSelectChoices(modelOption.options).some(
            (choice) => choice.value === requestedModel,
          )
        ) {
          yield* runtimeCell.value
            .setConfigOption(modelOption.id, requestedModel, {
              resendCurrentValue: flavor.alwaysSetModel === true,
            })
            .pipe(Effect.mapError(rejectedModel));
          appliedModel = requestedModel;
        }
      } else if (
        modelState != null &&
        (isCustomModel ||
          modelState.availableModels.some((model) => model.modelId === requestedModel))
      ) {
        if (modelState.currentModelId !== requestedModel) {
          yield* runtimeCell.value.setSessionModel(requestedModel).pipe(Effect.mapError(rejectedModel));
        }
        appliedModel = requestedModel;
      }
    }
    if (appliedModel !== undefined) {
      const applied = appliedModel;
      yield* Ref.update(activeSessionSetup, (setup) => {
        if (setup === null) {
          return setup;
        }
        const models = setup.sessionSetupResult.models;
        if (models == null || models.currentModelId === applied) {
          return setup;
        }
        return {
          ...setup,
          sessionSetupResult: {
            ...setup.sessionSetupResult,
            models: { ...models, currentModelId: applied },
          },
        };
      });
    }
    const configOptions = yield* runtimeCell.value.getConfigOptions;
    // Modes known to be permission levels are bounded by the thread's runtime mode, so model
    // options cannot widen it. A picked mode applies only when the flavor places it within
    // that bound; an unknown mode could be the agent's own skip-approval mode.
    const ceiling =
      flavor.runtimeModeForSessionMode === undefined ? undefined : runtimePolicy.runtimeMode;
    const isModeChoice = (id: string) =>
      id === ACP_SESSION_MODE_OPTION_ID ||
      configOptions.some(
        (option) =>
          option.id === id &&
          (option.category === "mode" || option.category === "collaboration_mode"),
      );
    const withinCeiling = (selection: { readonly id: string; readonly value: unknown }) => {
      if (ceiling === undefined || ceiling === "full-access" || !isModeChoice(selection.id)) {
        return true;
      }
      const granted =
        typeof selection.value === "string"
          ? flavor.runtimeModeForSessionMode?.(selection.value)
          : undefined;
      return granted !== undefined && !isRuntimeModeAbove(granted, ceiling);
    };
    const explicitSelections = modelSelection.options ?? [];
    const implicitSelections = unsetOptionDefaults.filter(
      (implicit) => !explicitSelections.some((selection) => selection.id === implicit.id),
    );
    const optionSelections = [...explicitSelections, ...implicitSelections].flatMap(
      (selection) => {
        if (flavor.ownedModelOptionIds?.includes(selection.id) === true) return [];
        if (!withinCeiling(selection)) return [];
        return [
          selection.value === ACP_EMPTY_OPTION_VALUE
            ? { ...selection, value: "" }
            : selection,
        ];
      },
    );
    const availableConfigIds = new Set(configOptions.map((option) => option.id));
    const hasNativeConfigWithSyntheticModeId = availableConfigIds.has(
      ACP_SESSION_MODE_OPTION_ID,
    );
    const modeSelection = hasNativeConfigWithSyntheticModeId
      ? undefined
      : optionSelections.find((selection) => selection.id === ACP_SESSION_MODE_OPTION_ID);
    const configSelections = hasNativeConfigWithSyntheticModeId
      ? optionSelections
      : optionSelections.filter((selection) => selection.id !== ACP_SESSION_MODE_OPTION_ID);
    // Probe descriptors union models; skip options absent from the live session and use agent defaults.
    const unsupportedConfigIds = configSelections
      .map((selection) => selection.id)
      .filter((id) => !availableConfigIds.has(id));
    if (unsupportedConfigIds.length > 0) {
      yield* Effect.logWarning(
        "ACP session does not expose requested configuration option(s)",
        {
          driver,
          sessionId: startResult.sessionId,
          optionIds: unsupportedConfigIds,
        },
      );
    }
    for (const selection of configSelections) {
      if (!availableConfigIds.has(selection.id)) continue;
      // Advertised values union models; skip per-model rejections instead of failing session open.
      const option = configOptions.find((candidate) => candidate.id === selection.id);
      if (
        option !== undefined &&
        option.type === "select" &&
        typeof selection.value === "string"
      ) {
        const advertisedValues = option.options.flatMap((entry) =>
          "value" in entry ? [entry.value] : entry.options.map((choice) => choice.value),
        );
        if (!advertisedValues.includes(selection.value)) continue;
      }
      yield* runtimeCell.value.setConfigOption(selection.id, selection.value).pipe(
        Effect.catchTags({
          AcpRequestError: (error) =>
            error.code === -32602
              ? Effect.logWarning("ACP session rejected a configuration option value", {
                  optionId: selection.id,
                  value: selection.value,
                  detail: error.message,
                })
              : Effect.fail(error),
        }),
      );
    }
    for (const selection of flavor.sessionConfigForPolicy?.(runtimePolicy) ?? []) {
      const option = (yield* runtimeCell.value.getConfigOptions).find(
        (candidate) => candidate.id === selection.id,
      );
      if (option?.type !== "select" || option.currentValue === selection.value) continue;
      const advertisedValues = option.options.flatMap((entry) =>
        "value" in entry ? [entry.value] : entry.options.map((choice) => choice.value),
      );
      if (!advertisedValues.includes(selection.value)) continue;
      yield* runtimeCell.value.setConfigOption(selection.id, selection.value);
    }
    const policyMode = flavor.sessionModeForPolicy?.(runtimePolicy);
    const modeLocked = flavor.lockSessionModeToPolicy && policyMode !== undefined;
    if (policyMode !== undefined) {
      yield* runtimeCell.value.setMode(policyMode);
    }
    const modeState = yield* runtimeCell.value.getModeState;
    if (
      !modeLocked &&
      modeSelection !== undefined &&
      typeof modeSelection.value === "string" &&
      modeState?.availableModes.some((mode) => mode.id === modeSelection.value) === true &&
      modeState.currentModeId !== modeSelection.value
    ) {
      yield* runtimeCell.value.setMode(modeSelection.value);
    }
    yield* validateModelSelection(modelSelection);
    yield* Ref.set(configuredModes, yield* readModes);
    yield* Ref.set(configuredRuntimeMode, runtimePolicy.runtimeMode);
    yield* publishSessionConfiguration(runtimeCell.value);
  });

  yield* configureSession(
    started,
    input.modelSelection,
    input.runtimePolicy,
    started.sessionId !== input.initialNativeThreadId ? unsetOptionDefaults : [],
  );
  yield* Ref.set(activeSelection, input.modelSelection);
  yield* Ref.set(activeInteractionMode, input.runtimePolicy.interactionMode);
  const createdAt = yield* DateTime.now;
  const providerSessionCell: { value: ProviderSession } = { value: {
    id: input.providerSessionId,
    driver,
    providerInstanceId: options.instanceId,
    status: "ready",
    cwd: input.runtimePolicy.cwd ?? process.cwd(),
    model: input.modelSelection.model,
    capabilities: {
      ...capabilities,
      sessions: {
        ...capabilities.sessions,
        supportsModelSwitchInSession:
          capabilities.sessions.supportsModelSwitchInSession ||
          canSwitchModelInSession(
            yield* runtimeCell.value.getConfigOptions,
            (yield* Ref.get(activeSessionSetup))?.sessionSetupResult.models,
          ),
      },
    },
    createdAt,
    updatedAt: createdAt,
    lastError: null,
  } };
  // Config options can first offer a model after setup, e.g. when a
  // session/load response arrives after replay idle. Upgrade-only: a
  // later partial config update must not revoke the switch mid-session.
  refreshModelSwitchCapabilityCell.value = Effect.gen(function* () {
    const { capabilities } = providerSessionCell.value;
    if (capabilities.sessions.supportsModelSwitchInSession) {
      return;
    }
    const supportsModelSwitchInSession = canSwitchModelInSession(
      yield* runtimeCell.value.getConfigOptions,
      (yield* Ref.get(activeSessionSetup))?.sessionSetupResult.models,
    );
    if (!supportsModelSwitchInSession) {
      return;
    }
    providerSessionCell.value = {
      ...providerSessionCell.value,
      capabilities: {
        ...capabilities,
        sessions: { ...capabilities.sessions, supportsModelSwitchInSession },
      },
      updatedAt: yield* DateTime.now,
    };
    yield* emitProviderEvent({ type: "provider_session.updated", driver, providerSession: providerSessionCell.value });
  });
  reportStartupPhaseCell.value = Effect.fn("AcpAdapter.reportStartupPhase")(function* (
    phase: string | undefined,
  ) {
    if (providerSessionCell.value.startupPhase === phase) return;
    const { startupPhase: _reported, ...reported } = providerSessionCell.value;
    providerSessionCell.value = {
      ...reported,
      ...(phase === undefined ? {} : { startupPhase: phase }),
      updatedAt: yield* DateTime.now,
    };
    yield* emitProviderEvent({ type: "provider_session.updated", driver, providerSession: providerSessionCell.value });
  });
  lateSessionSetup.openSessionConfigured = true;
  const pendingLateSessionSetup = lateSessionSetup.pending;
  lateSessionSetup.pending = null;
  if (pendingLateSessionSetup !== null) {
    yield* pendingLateSessionSetup;
  }
  return {
    unsetOptionDefaults,
    initialStart,
    started,
    steersWithPrompt,
    capabilities,
    canLoadSession,
    canResumeSession,
    supportsImagePrompts,
    activateSession,
    validateModelSelection,
    configureSession,
    createdAt,
    providerSessionCell,
    pendingLateSessionSetup,
  };
});

export type AcpSessionOpen = Effect.Success<ReturnType<typeof makeAcpSessionOpen>>;
