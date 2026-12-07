import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as EffectAcpErrors from "@mp-lb/simplkode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import { extractModelConfigId, parseSessionModeState } from "../runtimeModel.ts";
import type { AcpSessionRuntimeStartResult } from "./options.ts";
import { sessionConfigOptionsFromSetup } from "./configOptions.ts";
import type { AcpInitializeState, AcpStartedState, AcpStartState } from "./state.ts";
import { isAcpAuthenticationRequired, selectAcpAgentAuthMethod } from "./auth.ts";
import type { AcpRuntimeState } from "./runtimeState.ts";
import type { AcpRuntimeRequests } from "./requests.ts";
import type { AcpRuntimeClient } from "./client.ts";
import type { AcpRuntimeSessionLoad } from "./sessionLoad.ts";

/**
 * Starting the runtime: initializing the agent, authenticating, and creating, loading or
 * resuming the session.
 */
export const makeAcpRuntimeStartup = (
  ctx: AcpRuntimeState &
    AcpRuntimeRequests &
    AcpRuntimeClient &
    AcpRuntimeSessionLoad,
) => {
  const {
    acp,
    configOptionsRef,
    ensureConnected,
    followLateSessionLoad,
    initializeClientCapabilities,
    initializeStateRef,
    modeStateRef,
    notificationSemaphore,
    options,
    processSessionUpdate,
    runLoadSessionWithReplayIdle,
    runLoggedRequest,
    sessionChangeCountRef,
    startStateRef,
    startupMetadataRef,
    terminationErrorRef,
    withStartupTimeout,
  } = ctx;
  const initializeOnce = Effect.gen(function* () {
    const initializePayload = {
      protocolVersion: 2,
      clientCapabilities: initializeClientCapabilities,
      clientInfo: options.clientInfo,
      ...(options.initializeMeta === undefined ? {} : { _meta: options.initializeMeta }),
    } satisfies EffectAcpSchema.InitializeRequest;

    const initializeResult = yield* runLoggedRequest(
      "initialize",
      initializePayload,
      withStartupTimeout("initialize", acp.agent.initialize(initializePayload)),
    );
    yield* options.onInitialized?.(initializeResult) ?? Effect.void;
    return initializeResult;
  });

  const initialize = Effect.gen(function* () {
    yield* ensureConnected;
    const deferred = yield* Deferred.make<
      EffectAcpSchema.InitializeResponse,
      EffectAcpErrors.AcpError
    >();
    const effect = yield* Ref.modify(initializeStateRef, (state) => {
      switch (state._tag) {
        case "Started":
          return [Effect.succeed(state.result), state] as const;
        case "Starting":
          return [Deferred.await(state.deferred), state] as const;
        case "NotStarted":
          return [
            initializeOnce.pipe(
              Effect.tap((result) =>
                Ref.set(initializeStateRef, { _tag: "Started", result }).pipe(
                  Effect.andThen(Deferred.succeed(deferred, result)),
                ),
              ),
              Effect.onError((cause) =>
                Deferred.failCause(deferred, cause).pipe(
                  Effect.andThen(Ref.set(initializeStateRef, { _tag: "NotStarted" })),
                ),
              ),
            ),
            { _tag: "Starting", deferred } satisfies AcpInitializeState,
          ] as const;
      }
    });
    return yield* effect;
  });

  const sessionMcpServers = (
    initializeResult: EffectAcpSchema.InitializeResponse,
  ): ReadonlyArray<EffectAcpSchema.McpServer> => {
    const servers = options.mcpServers ?? [];
    // Stdio is the only transport every agent must accept; an agent that
    // does not advertise http rejects the whole session over one entry
    // unless its flavor opted in (`acceptsUnadvertisedHttpMcp`).
    return initializeResult.agentCapabilities?.mcpCapabilities?.http === true ||
      options.acceptsUnadvertisedHttpMcp === true
      ? servers
      : servers.filter((server) => !("type" in server) || server.type !== "http");
  };

  const sessionSetupFields = (initializeResult: EffectAcpSchema.InitializeResponse) => {
    const meta = options.sessionMeta?.(initializeResult);
    const additionalDirectories = [
      ...(options.additionalDirectories ?? []),
      ...(initializeResult.agentCapabilities?.sessionCapabilities?.additionalDirectories == null
        ? []
        : (options.extraRoots ?? [])),
    ];
    return {
      ...(additionalDirectories.length > 0 ? { additionalDirectories } : {}),
      ...(meta == null ? {} : { _meta: meta }),
    };
  };

  const startOnce = Effect.gen(function* () {
    const initializeResult = yield* initialize;

    const authenticateAfterRequired = Effect.fn("AcpSessionRuntime.authenticateAfterRequired")(
      function* (
        authRequiredError: EffectAcpErrors.AcpError,
      ): Effect.fn.Return<void, EffectAcpErrors.AcpError> {
        const configuredAuthMethodId = options.authMethodId?.trim();
        const authMethod = selectAcpAgentAuthMethod(
          initializeResult.authMethods,
          configuredAuthMethodId,
        );
        if (
          configuredAuthMethodId &&
          initializeResult.authMethods !== undefined &&
          authMethod === undefined
        ) {
          return yield* new EffectAcpErrors.AcpTransportError({
            detail: `ACP agent did not advertise configured authentication method "${configuredAuthMethodId}"`,
            cause: { configuredAuthMethodId, authMethods: initializeResult.authMethods },
          });
        }
        if (
          authMethod !== undefined &&
          authMethod.type !== undefined &&
          authMethod.type !== "agent"
        ) {
          return yield* new EffectAcpErrors.AcpTransportError({
            detail: `ACP authentication method "${authMethod.id}" requires ${authMethod.type} authentication, which cannot run inside a headless provider session`,
            cause: authMethod,
          });
        }

        const authMethodId = authMethod?.id ?? configuredAuthMethodId;
        if (!authMethodId) {
          return yield* authRequiredError;
        }

        const authenticatePayload = {
          methodId: authMethodId,
        } satisfies EffectAcpSchema.AuthenticateRequest;
        yield* runLoggedRequest(
          "authenticate",
          authenticatePayload,
          acp.agent.authenticate(authenticatePayload),
        );
      },
    );

    const setupSession = Effect.gen(function* () {
      let sessionId: string;
      let sessionSetupResult:
        | EffectAcpSchema.LoadSessionResponse
        | EffectAcpSchema.NewSessionResponse
        | EffectAcpSchema.ResumeSessionResponse;
      const additionalDirectories = sessionSetupFields(initializeResult);
      const mcpServers = sessionMcpServers(initializeResult);
      if (options.resumeSessionId) {
        sessionId = options.resumeSessionId;
        if (
          initializeResult.agentCapabilities?.loadSession === true &&
          options.resumeMethod !== "resume"
        ) {
          const loadPayload = {
            sessionId,
            cwd: options.cwd,
            ...additionalDirectories,
            mcpServers,
          } satisfies EffectAcpSchema.LoadSessionRequest;
          sessionSetupResult = yield* runLoadSessionWithReplayIdle(loadPayload, initializeResult);
        } else if (initializeResult.agentCapabilities?.sessionCapabilities?.resume != null) {
          const resumePayload = {
            sessionId,
            cwd: options.cwd,
            ...additionalDirectories,
            mcpServers,
          } satisfies EffectAcpSchema.ResumeSessionRequest;
          sessionSetupResult = yield* runLoggedRequest(
            "session/resume",
            resumePayload,
            withStartupTimeout("session/resume", acp.agent.resumeSession(resumePayload)),
          );
        } else {
          return yield* new EffectAcpErrors.AcpRequestError({
            code: -32601,
            errorMessage: "ACP agent does not advertise session/load or session/resume support",
          });
        }
      } else {
        const createPayload = {
          cwd: options.cwd,
          mcpServers,
          ...additionalDirectories,
        } satisfies EffectAcpSchema.NewSessionRequest;
        const created = yield* runLoggedRequest(
          "session/new",
          createPayload,
          withStartupTimeout("session/new", acp.agent.createSession(createPayload)),
        );
        sessionId = created.sessionId;
        sessionSetupResult = created;
      }

      return { sessionId, sessionSetupResult };
    });

    if (options.authenticateEagerly === true) {
      // The configured method is authoritative here: Antigravity accepts
      // methods (API key, Vertex) it does not list in `initialize`.
      const authenticatePayload = {
        methodId: options.authMethodId ?? "",
      } satisfies EffectAcpSchema.AuthenticateRequest;
      yield* runLoggedRequest(
        "authenticate",
        authenticatePayload,
        acp.agent.authenticate(authenticatePayload),
      );
    }
    const { sessionId, sessionSetupResult } = yield* setupSession.pipe(
      Effect.catchIf(
        (error) =>
          !(!isAcpAuthenticationRequired(error) || options.authenticateOnAuthRequired === false),
        (error) => authenticateAfterRequired(error).pipe(Effect.andThen(setupSession)),
      ),
    );

    yield* Ref.set(modeStateRef, parseSessionModeState(sessionSetupResult));
    yield* SubscriptionRef.set(configOptionsRef, sessionConfigOptionsFromSetup(sessionSetupResult));

    const nextState = {
      sessionId,
      initializeResult,
      sessionSetupResult,
      modelConfigId: extractModelConfigId(sessionSetupResult),
    } satisfies AcpStartedState;
    return nextState;
  });

  const start = Effect.gen(function* () {
    yield* ensureConnected;
    const deferred = yield* Deferred.make<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError>();
    const effect = yield* Ref.modify(startStateRef, (state) => {
      switch (state._tag) {
        case "Started":
          return [Effect.succeed(state.result), state] as const;
        case "Starting":
          return [Deferred.await(state.deferred), state] as const;
        case "NotStarted":
          return [
            startOnce.pipe(
              Effect.tap((result) =>
                notificationSemaphore.withPermit(
                  Effect.gen(function* () {
                    const error = yield* Ref.get(terminationErrorRef);
                    if (Option.isSome(error)) {
                      return yield* error.value;
                    }
                    yield* Ref.set(startStateRef, { _tag: "Started", result });
                    const changeCountBeforeMetadata = yield* Ref.get(sessionChangeCountRef);
                    const metadata = yield* Ref.getAndSet(startupMetadataRef, []);
                    for (const notification of metadata) {
                      if (notification.sessionId === result.sessionId) {
                        yield* processSessionUpdate(notification);
                      }
                    }
                    yield* followLateSessionLoad(result, changeCountBeforeMetadata);
                    yield* Deferred.succeed(deferred, result);
                  }),
                ),
              ),
              Effect.onError((cause) =>
                Deferred.failCause(deferred, cause).pipe(
                  Effect.andThen(Ref.set(startStateRef, { _tag: "NotStarted" })),
                  Effect.andThen(Ref.set(startupMetadataRef, [])),
                ),
              ),
            ),
            { _tag: "Starting", deferred } satisfies AcpStartState,
          ] as const;
      }
    });
    return yield* effect;
  });
  return { initializeOnce, initialize, sessionMcpServers, sessionSetupFields, startOnce, start };
};
