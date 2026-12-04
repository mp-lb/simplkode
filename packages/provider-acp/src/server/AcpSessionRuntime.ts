// From T3 Code's packages/provider-acp/src/server/AcpSessionRuntime.ts: the runtime service and
// the object make returns. AcpSessionRuntime/ holds its helpers by concern (options, process tree
// containment on Linux, POSIX and Windows, session updates, config options, auth) and the
// factories make chains: state, requests, spawning, the process group, the ACP client,
// configuration, session load, startup and prompts.

import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as EffectAcpClient from "@mp-lb/simplcode-effect-acp/client";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import * as EffectAcpProtocol from "@mp-lb/simplcode-effect-acp/protocol";
import { type AcpSessionModeState, parseSessionModeState } from "./runtimeModel.ts";
import {
  type AcpSessionRuntimeEvent,
  type AcpSessionRuntimeOptions,
  type AcpSessionRuntimeStartResult,
} from "./AcpSessionRuntime/options.ts";
import { AcpProcessGroupTerminationError } from "./AcpSessionRuntime/errors.ts";
import { closeActiveAssistantSegment } from "./AcpSessionRuntime/sessionUpdates.ts";
import { type AcpActivePrompt } from "./AcpSessionRuntime/state.ts";
import { makeAcpRuntimeState } from "./AcpSessionRuntime/runtimeState.ts";
import { makeAcpRuntimeRequests } from "./AcpSessionRuntime/requests.ts";
import { makeAcpRuntimeSpawn } from "./AcpSessionRuntime/spawn.ts";
import { makeAcpRuntimeProcessGroup } from "./AcpSessionRuntime/processGroup.ts";
import { makeAcpRuntimeClient } from "./AcpSessionRuntime/client.ts";
import { makeAcpRuntimeConfiguration } from "./AcpSessionRuntime/configuration.ts";
import { makeAcpRuntimeSessionLoad } from "./AcpSessionRuntime/sessionLoad.ts";
import { makeAcpRuntimeStartup } from "./AcpSessionRuntime/startup.ts";
import { makeAcpRuntimePrompts } from "./AcpSessionRuntime/prompts.ts";
export {
  type AcpSessionRequestLogEvent,
  type AcpSessionRuntimeEvent,
  type AcpSessionRuntimeOptions,
  type AcpSessionRuntimeStartResult,
  type AcpSpawnInput,
} from "./AcpSessionRuntime/options.ts";
export { AcpProcessGroupTerminationError } from "./AcpSessionRuntime/errors.ts";
export {
  makePosixProcessTreeController,
  posixProcessIsZombie,
} from "./AcpSessionRuntime/posixProcessTree.ts";

export class AcpSessionRuntime extends Context.Service<
  AcpSessionRuntime,
  {
    readonly handleRequestPermission: EffectAcpClient.AcpClient["Service"]["handleRequestPermission"];
    readonly handleElicitation: EffectAcpClient.AcpClient["Service"]["handleElicitation"];
    readonly handleReadTextFile: EffectAcpClient.AcpClient["Service"]["handleReadTextFile"];
    readonly handleWriteTextFile: EffectAcpClient.AcpClient["Service"]["handleWriteTextFile"];
    readonly handleCreateTerminal: EffectAcpClient.AcpClient["Service"]["handleCreateTerminal"];
    readonly handleTerminalOutput: EffectAcpClient.AcpClient["Service"]["handleTerminalOutput"];
    readonly handleTerminalWaitForExit: EffectAcpClient.AcpClient["Service"]["handleTerminalWaitForExit"];
    readonly handleTerminalKill: EffectAcpClient.AcpClient["Service"]["handleTerminalKill"];
    readonly handleTerminalRelease: EffectAcpClient.AcpClient["Service"]["handleTerminalRelease"];
    readonly handleSessionUpdate: EffectAcpClient.AcpClient["Service"]["handleSessionUpdate"];
    readonly handleElicitationComplete: EffectAcpClient.AcpClient["Service"]["handleElicitationComplete"];
    readonly handleUnknownExtRequest: EffectAcpClient.AcpClient["Service"]["handleUnknownExtRequest"];
    readonly handleUnknownExtNotification: EffectAcpClient.AcpClient["Service"]["handleUnknownExtNotification"];
    readonly handleExtRequest: EffectAcpClient.AcpClient["Service"]["handleExtRequest"];
    readonly handleExtNotification: EffectAcpClient.AcpClient["Service"]["handleExtNotification"];
    /** Reads capabilities without authentication, session creation, or MCP startup. */
    readonly initialize: () => Effect.Effect<
      EffectAcpSchema.InitializeResponse,
      EffectAcpErrors.AcpError
    >;
    readonly authenticate?: (methodId: string) => Effect.Effect<void, EffectAcpErrors.AcpError>;
    readonly start: () => Effect.Effect<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError>;
    readonly getEvents: () => Stream.Stream<AcpSessionRuntimeEvent, never>;
    readonly drainEvents: Effect.Effect<void>;
    readonly getModeState: Effect.Effect<AcpSessionModeState | undefined>;
    readonly getConfigOptions: Effect.Effect<ReadonlyArray<EffectAcpSchema.SessionConfigOption>>;
    /** The current configuration options, then each later change. */
    readonly configOptionChanges: Stream.Stream<ReadonlyArray<EffectAcpSchema.SessionConfigOption>>;
    readonly loadSession: (
      sessionId: string,
    ) => Effect.Effect<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError>;
    readonly resumeSession: (
      sessionId: string,
    ) => Effect.Effect<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError>;
    readonly forkSession: (
      sessionId: string,
      meta?: NonNullable<EffectAcpSchema.ForkSessionRequest["_meta"]>,
    ) => Effect.Effect<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError>;
    readonly listSessions: (
      cursor?: string,
    ) => Effect.Effect<EffectAcpSchema.ListSessionsResponse, EffectAcpErrors.AcpError>;
    readonly closeSession: (
      sessionId?: string,
    ) => Effect.Effect<EffectAcpSchema.CloseSessionResponse, EffectAcpErrors.AcpError>;
    readonly deleteSession: (
      sessionId: string,
    ) => Effect.Effect<EffectAcpSchema.DeleteSessionResponse, EffectAcpErrors.AcpError>;
    readonly listProviders: Effect.Effect<
      EffectAcpSchema.ListProvidersResponse,
      EffectAcpErrors.AcpError
    >;
    readonly setProvider: (
      provider: EffectAcpSchema.SetProviderRequest,
    ) => Effect.Effect<EffectAcpSchema.SetProviderResponse, EffectAcpErrors.AcpError>;
    readonly disableProvider: (
      providerId: string,
    ) => Effect.Effect<EffectAcpSchema.DisableProviderResponse, EffectAcpErrors.AcpError>;
    readonly logout: Effect.Effect<EffectAcpSchema.LogoutResponse, EffectAcpErrors.AcpError>;
    /**
     * options.dispatched settles when cancel can target this prompt. options.released lets the
     * next prompt go out while this one's response is still held; it still resolves this call.
     */
    readonly prompt: (
      payload: Omit<EffectAcpSchema.PromptRequest, "sessionId">,
      options?: {
        readonly dispatched?: Deferred.Deferred<void>;
        readonly released?: Deferred.Deferred<void>;
      },
    ) => Effect.Effect<EffectAcpSchema.PromptResponse, EffectAcpErrors.AcpError>;
    readonly cancel: Effect.Effect<void, EffectAcpErrors.AcpError>;
    readonly terminateProcessGroup?: Effect.Effect<void, AcpProcessGroupTerminationError>;
    readonly setMode: (
      modeId: string,
    ) => Effect.Effect<EffectAcpSchema.SetSessionModeResponse, EffectAcpErrors.AcpError>;
    readonly setSessionModel: (
      modelId: string,
      meta?: EffectAcpSchema.SetSessionModelRequest["_meta"],
    ) => Effect.Effect<EffectAcpSchema.SetSessionModelResponse, EffectAcpErrors.AcpError>;
    /**
     * Writes a session configuration option. A select value the option does
     * not list is refused unless `allowUnlistedValue` is set, for agents that
     * take any value and judge it themselves (a custom model id the agent
     * does not list).
     */
    readonly setConfigOption: (
      configId: string,
      value: string | boolean,
      options?: {
        readonly allowUnlistedValue?: boolean;
        /** Sends the write even when the cached value already matches it. */
        readonly resendCurrentValue?: boolean;
      },
    ) => Effect.Effect<EffectAcpSchema.SetSessionConfigOptionResponse, EffectAcpErrors.AcpError>;
    readonly setModel: (model: string) => Effect.Effect<void, EffectAcpErrors.AcpError>;
    readonly request: (
      method: string,
      payload: unknown,
    ) => Effect.Effect<unknown, EffectAcpErrors.AcpError>;
    readonly notify: (
      method: string,
      payload: unknown,
    ) => Effect.Effect<void, EffectAcpErrors.AcpError>;
  }
>()("@t3tools/provider-acp/server/AcpSessionRuntime") {}

const make = Effect.fn("AcpSessionRuntime.make")(function* (
  options: AcpSessionRuntimeOptions,
): Effect.fn.Return<
  AcpSessionRuntime["Service"],
  EffectAcpErrors.AcpError,
  ChildProcessSpawner.ChildProcessSpawner | SecureRandom.SecureRandom | Scope.Scope
> {
  const acpRuntimeState = yield* makeAcpRuntimeState(options);
  const acpRuntimeRequests = makeAcpRuntimeRequests(acpRuntimeState);
  const acpRuntimeSpawn = yield* makeAcpRuntimeSpawn(acpRuntimeState);
  const acpRuntimeProcessGroup = yield* makeAcpRuntimeProcessGroup({
    ...acpRuntimeState,
    ...acpRuntimeRequests,
    ...acpRuntimeSpawn,
  });
  const acpRuntimeClient = yield* makeAcpRuntimeClient({
    ...acpRuntimeState,
    ...acpRuntimeRequests,
    ...acpRuntimeSpawn,
  });
  const acpRuntimeConfiguration = makeAcpRuntimeConfiguration({
    ...acpRuntimeState,
    ...acpRuntimeRequests,
    ...acpRuntimeClient,
  });
  const acpRuntimeSessionLoad = makeAcpRuntimeSessionLoad({
    ...acpRuntimeState,
    ...acpRuntimeRequests,
    ...acpRuntimeClient,
    ...acpRuntimeConfiguration,
  });
  const acpRuntimeStartup = makeAcpRuntimeStartup({
    ...acpRuntimeState,
    ...acpRuntimeRequests,
    ...acpRuntimeClient,
    ...acpRuntimeSessionLoad,
  });
  const acpRuntimePrompts = makeAcpRuntimePrompts({
    ...acpRuntimeState,
    ...acpRuntimeRequests,
    ...acpRuntimeSpawn,
    ...acpRuntimeClient,
    ...acpRuntimeConfiguration,
  });
  const {
    activePromptRef,
    assistantSegmentRef,
    assistantUpdatesOpenRef,
    configOptionsRef,
    eventQueue,
    modeStateRef,
    notificationSemaphore,
    promptDispatchSemaphore,
    promptSerializationSemaphore,
    runtimeScope,
  } = acpRuntimeState;
  const { ensureConnected, runLoggedRequest, runLoggedSessionWrite } = acpRuntimeRequests;
  const { terminateProcessGroup } = acpRuntimeProcessGroup;
  const { acp } = acpRuntimeClient;
  const { getStartedState, setConfigOption, updateCurrentModeId } = acpRuntimeConfiguration;
  const {
    adoptSession,
    cancelLateSessionLoad,
    followLateSessionLoad,
    runLoadSessionWithReplayIdle,
  } = acpRuntimeSessionLoad;
  const { initialize, sessionMcpServers, sessionSetupFields, start } = acpRuntimeStartup;
  const { cancel, drainEvents, joinPrompt, retireRuntime } = acpRuntimePrompts;

  return {
    handleRequestPermission: acp.handleRequestPermission,
    handleElicitation: acp.handleElicitation,
    handleReadTextFile: acp.handleReadTextFile,
    handleWriteTextFile: acp.handleWriteTextFile,
    handleCreateTerminal: acp.handleCreateTerminal,
    handleTerminalOutput: acp.handleTerminalOutput,
    handleTerminalWaitForExit: acp.handleTerminalWaitForExit,
    handleTerminalKill: acp.handleTerminalKill,
    handleTerminalRelease: acp.handleTerminalRelease,
    handleSessionUpdate: acp.handleSessionUpdate,
    handleElicitationComplete: acp.handleElicitationComplete,
    handleUnknownExtRequest: acp.handleUnknownExtRequest,
    handleUnknownExtNotification: acp.handleUnknownExtNotification,
    handleExtRequest: acp.handleExtRequest,
    handleExtNotification: acp.handleExtNotification,
    initialize: () => initialize,
    authenticate: (methodId) =>
      initialize.pipe(
        Effect.andThen(
          runLoggedRequest("authenticate", { methodId }, acp.agent.authenticate({ methodId })),
        ),
        Effect.asVoid,
      ),
    start: () => start,
    getEvents: () => Stream.fromQueue(eventQueue),
    drainEvents,
    getModeState: Ref.get(modeStateRef),
    getConfigOptions: SubscriptionRef.get(configOptionsRef),
    configOptionChanges: SubscriptionRef.changes(configOptionsRef),
    loadSession: (sessionId) =>
      start.pipe(
        Effect.flatMap((started) => {
          const requestPayload = {
            sessionId,
            cwd: options.cwd,
            ...sessionSetupFields(started.initializeResult),
            mcpServers: sessionMcpServers(started.initializeResult),
          } satisfies EffectAcpSchema.LoadSessionRequest;
          return runLoadSessionWithReplayIdle(requestPayload, started.initializeResult);
        }),
        Effect.flatMap((response) => adoptSession(sessionId, response)),
        Effect.tap((started) => followLateSessionLoad(started)),
      ),
    resumeSession: (sessionId) =>
      start.pipe(
        Effect.tap(() => cancelLateSessionLoad),
        Effect.flatMap((started) => {
          const requestPayload = {
            sessionId,
            cwd: options.cwd,
            ...sessionSetupFields(started.initializeResult),
            mcpServers: sessionMcpServers(started.initializeResult),
          } satisfies EffectAcpSchema.ResumeSessionRequest;
          return runLoggedRequest(
            "session/resume",
            requestPayload,
            acp.agent.resumeSession(requestPayload),
          );
        }),
        Effect.flatMap((response) => adoptSession(sessionId, response)),
      ),
    forkSession: (sessionId, meta) =>
      start.pipe(
        Effect.tap(() => cancelLateSessionLoad),
        Effect.flatMap((started) => {
          const requestPayload = {
            sessionId,
            cwd: options.cwd,
            ...sessionSetupFields(started.initializeResult),
            mcpServers: sessionMcpServers(started.initializeResult),
            ...(meta === undefined ? {} : { _meta: meta }),
          } satisfies EffectAcpSchema.ForkSessionRequest;
          return runLoggedRequest(
            "session/fork",
            requestPayload,
            acp.agent.forkSession(requestPayload),
          );
        }),
        Effect.flatMap((response) => adoptSession(response.sessionId, response)),
      ),
    listSessions: (cursor) => {
      const requestPayload = {
        cwd: options.cwd,
        ...(cursor === undefined ? {} : { cursor }),
      } satisfies EffectAcpSchema.ListSessionsRequest;
      return initialize.pipe(
        Effect.filterOrFail(
          (initialized) => initialized.agentCapabilities?.sessionCapabilities?.list != null,
          () =>
            new EffectAcpErrors.AcpRequestError({
              code: -32601,
              errorMessage: "ACP agent does not advertise session/list support",
            }),
        ),
        Effect.andThen(
          runLoggedRequest("session/list", requestPayload, acp.agent.listSessions(requestPayload)),
        ),
      );
    },
    closeSession: (sessionId) =>
      start.pipe(
        Effect.flatMap((started) => {
          const requestPayload = {
            sessionId: sessionId ?? started.sessionId,
          } satisfies EffectAcpSchema.CloseSessionRequest;
          return runLoggedRequest(
            "session/close",
            requestPayload,
            acp.agent.closeSession(requestPayload),
          );
        }),
      ),
    deleteSession: (sessionId) =>
      initialize.pipe(
        Effect.filterOrFail(
          (initialized) => initialized.agentCapabilities?.sessionCapabilities?.delete != null,
          () =>
            new EffectAcpErrors.AcpRequestError({
              code: -32601,
              errorMessage: "ACP agent does not advertise session/delete support",
            }),
        ),
        Effect.andThen(
          runLoggedRequest("session/delete", { sessionId }, acp.agent.deleteSession({ sessionId })),
        ),
      ),
    listProviders: initialize.pipe(
      Effect.filterOrFail(
        (initialized) => initialized.agentCapabilities?.providers != null,
        () =>
          new EffectAcpErrors.AcpRequestError({
            code: -32601,
            errorMessage: "ACP agent does not advertise provider configuration support",
          }),
      ),
      Effect.andThen(runLoggedRequest("providers/list", {}, acp.agent.listProviders({}))),
    ),
    setProvider: (provider) =>
      initialize.pipe(
        Effect.filterOrFail(
          (initialized) => initialized.agentCapabilities?.providers != null,
          () =>
            new EffectAcpErrors.AcpRequestError({
              code: -32601,
              errorMessage: "ACP agent does not advertise provider configuration support",
            }),
        ),
        Effect.andThen(
          runLoggedRequest(
            "providers/set",
            {
              ...provider,
              ...(provider.headers === undefined
                ? {}
                : {
                    headers: Object.fromEntries(
                      Object.keys(provider.headers).map((name) => [name, "[redacted]"]),
                    ),
                  }),
            },
            acp.agent.setProvider(provider),
          ),
        ),
      ),
    disableProvider: (providerId) => {
      const request = { providerId } satisfies EffectAcpSchema.DisableProviderRequest;
      return initialize.pipe(
        Effect.filterOrFail(
          (initialized) => initialized.agentCapabilities?.providers != null,
          () =>
            new EffectAcpErrors.AcpRequestError({
              code: -32601,
              errorMessage: "ACP agent does not advertise provider configuration support",
            }),
        ),
        Effect.andThen(
          runLoggedRequest("providers/disable", request, acp.agent.disableProvider(request)),
        ),
      );
    },
    logout: initialize.pipe(
      Effect.filterOrFail(
        (initialized) => initialized.agentCapabilities?.auth?.logout != null,
        () =>
          new EffectAcpErrors.AcpRequestError({
            code: -32601,
            errorMessage: "ACP agent does not advertise logout support",
          }),
      ),
      Effect.andThen(runLoggedRequest("logout", {}, acp.agent.logout({}))),
    ),
    prompt: (payload, promptOptions?) =>
      promptSerializationSemaphore
        .withPermit(
          Effect.acquireUseRelease(
            promptDispatchSemaphore.withPermit(
              Effect.gen(function* () {
                const started = yield* getStartedState;
                yield* closeActiveAssistantSegment({ queue: eventQueue, assistantSegmentRef });
                yield* Ref.set(assistantUpdatesOpenRef, true);
                const requestPayload = {
                  sessionId: started.sessionId,
                  ...payload,
                } satisfies EffectAcpSchema.PromptRequest;
                const completed = yield* Deferred.make<void>();
                const queued = yield* Deferred.make<void>();
                const fiber = yield* runLoggedRequest(
                  "session/prompt",
                  requestPayload,
                  acp.agent
                    .prompt(requestPayload)
                    .pipe(
                      Effect.provideService(EffectAcpProtocol.AcpOutgoingQueued, queued),
                      Effect.ensuring(Deferred.succeed(queued, undefined)),
                    ),
                ).pipe(Effect.forkIn(runtimeScope));
                const active = { fiber, completed, queued } satisfies AcpActivePrompt;
                yield* Ref.set(activePromptRef, Option.some(active));
                if (promptOptions?.dispatched) {
                  yield* Deferred.succeed(promptOptions.dispatched, undefined);
                }
                return active;
              }).pipe(notificationSemaphore.withPermit),
            ),
            (activePrompt) => {
              const settled = joinPrompt(activePrompt.fiber).pipe(
                Effect.tap(() =>
                  closeActiveAssistantSegment({ queue: eventQueue, assistantSegmentRef }),
                ),
                Effect.map((response) => ({ _tag: "Settled" as const, response })),
              );
              return promptOptions?.released === undefined
                ? settled
                : Effect.raceFirst(
                    settled,
                    Deferred.await(promptOptions.released).pipe(
                      Effect.as({ _tag: "Released" as const, fiber: activePrompt.fiber }),
                    ),
                  );
            },
            (activePrompt, result) =>
              Effect.gen(function* () {
                if (Exit.isSuccess(result) && result.value._tag === "Released") {
                  yield* Ref.set(activePromptRef, Option.none());
                  yield* Deferred.succeed(activePrompt.completed, undefined);
                  return;
                }
                if (
                  options.cancelBehavior === "wait-for-prompt" &&
                  Exit.isFailure(result) &&
                  Cause.hasInterrupts(result.cause)
                ) {
                  yield* retireRuntime(
                    new EffectAcpErrors.AcpTransportError({
                      method: "session/prompt",
                      detail: "The ACP prompt stopped before the agent confirmed completion.",
                      cause: undefined,
                    }),
                  );
                }
                yield* Fiber.interrupt(activePrompt.fiber).pipe(Effect.ignore);
                yield* Ref.set(activePromptRef, Option.none());
                yield* Deferred.succeed(activePrompt.completed, undefined);
              }),
          ),
        )
        .pipe(
          Effect.flatMap((outcome) =>
            outcome._tag === "Settled"
              ? Effect.succeed(outcome.response)
              : joinPrompt(outcome.fiber),
          ),
        ),
    // A cancel that waits for its prompt holds the dispatch permit, so a next prompt cannot reach
    // the agent ahead of it and take the cancel meant for the prompt before.
    cancel:
      options.cancelBehavior === "wait-for-prompt" || options.interruptPromptOnCancel === false
        ? promptDispatchSemaphore.withPermit(cancel)
        : cancel,
    ...(options.ownDetachedProcessGroup === true ? { terminateProcessGroup } : {}),
    // A session's mode is its `category: "mode"` config option. ACP v1 agents
    // that only advertise `modes` (gemini-cli) take `session/set_mode`
    // instead, which ACP v2 removed.
    setMode: Effect.fn("AcpSessionRuntime.setMode")(function* (modeId) {
      const modeState = yield* Ref.get(modeStateRef);
      if (modeState?.currentModeId === modeId) {
        return {} satisfies EffectAcpSchema.SetSessionModeResponse;
      }
      const modeConfigOption = (yield* SubscriptionRef.get(configOptionsRef))?.find(
        (option) => option.category === "mode" && option.type === "select",
      );
      if (modeConfigOption === undefined && modeState !== undefined) {
        const started = yield* getStartedState;
        const payload = { sessionId: started.sessionId, modeId };
        yield* runLoggedSessionWrite(
          "session/set_mode",
          payload,
          acp.agent.setSessionMode(payload),
        );
        yield* updateCurrentModeId(modeId);
        return {} satisfies EffectAcpSchema.SetSessionModeResponse;
      }
      const response = yield* setConfigOption(modeConfigOption?.id ?? "mode", modeId);
      const reported = parseSessionModeState({ configOptions: response.configOptions });
      if (reported === undefined) {
        yield* updateCurrentModeId(modeId);
      } else {
        yield* updateCurrentModeId(reported.currentModeId);
      }
      return {} satisfies EffectAcpSchema.SetSessionModeResponse;
    }),
    setSessionModel: (modelId, meta) =>
      getStartedState.pipe(
        Effect.flatMap((started) => {
          const payload = {
            sessionId: started.sessionId,
            modelId,
            ...(meta === undefined ? {} : { _meta: meta }),
          };
          return runLoggedSessionWrite(
            "session/set_model",
            payload,
            acp.agent.setSessionModel(payload),
          );
        }),
      ),
    setConfigOption,
    setModel: (model) =>
      getStartedState.pipe(
        Effect.flatMap((started) => setConfigOption(started.modelConfigId ?? "model", model)),
        Effect.asVoid,
      ),

    request: (method, payload) =>
      ensureConnected.pipe(
        Effect.andThen(runLoggedRequest(method, payload, acp.raw.request(method, payload))),
      ),
    notify: (method, payload) =>
      ensureConnected.pipe(Effect.andThen(acp.raw.notify(method, payload))),
  } satisfies AcpSessionRuntime["Service"];
});

export const layer = (
  options: AcpSessionRuntimeOptions,
): Layer.Layer<
  AcpSessionRuntime,
  EffectAcpErrors.AcpError,
  ChildProcessSpawner.ChildProcessSpawner | SecureRandom.SecureRandom
> => Layer.effect(AcpSessionRuntime, make(options));
