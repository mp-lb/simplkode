import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import type * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import * as HostProcess from "@mp-lb/simplcode-shared/HostProcess";
import type { AcpSessionModeState, SessionLoadGate } from "../runtimeModel.ts";
import type { AcpSessionRuntimeEvent, AcpSessionRuntimeOptions } from "./options.ts";
import type { AcpAssistantSegmentState, AcpToolCallTrackedState } from "./sessionUpdates.ts";
import { sessionConfigOptionsFromSetup } from "./configOptions.ts";
import type { AcpActivePrompt, AcpInitializeState, AcpStartState } from "./state.ts";

/**
 * The runtime's records: its scope, event queue, tool calls, config options, start state,
 * prompts and session load state.
 */
export const makeAcpRuntimeState = Effect.fnUntraced(function* (options: AcpSessionRuntimeOptions) {
  const random = yield* SecureRandom.SecureRandom;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const hostPlatform = yield* HostProcess.Platform;
  const runtimeScope = yield* Scope.fork(yield* Scope.Scope);
  const eventQueue = yield* Queue.unbounded<AcpSessionRuntimeEvent>();
  const modeStateRef = yield* Ref.make<AcpSessionModeState | undefined>(undefined);
  const toolCallsRef = yield* Ref.make(new Map<string, AcpToolCallTrackedState>());
  const shownToolCallIds = new Set<string>();
  const assistantItemRuntimeId = yield* random.uuidV4().pipe(
    Effect.mapError(
      (cause) =>
        new EffectAcpErrors.AcpTransportError({
          detail: "Failed to generate an ACP assistant item runtime identifier.",
          cause,
        }),
    ),
  );
  const assistantSegmentRef = yield* Ref.make<AcpAssistantSegmentState>({ nextSegmentIndex: 0 });
  const configOptionsRef = yield* SubscriptionRef.make(sessionConfigOptionsFromSetup(undefined));
  const initializeStateRef = yield* Ref.make<AcpInitializeState>({ _tag: "NotStarted" });
  const startStateRef = yield* Ref.make<AcpStartState>({ _tag: "NotStarted" });
  const startupMetadataRef = yield* Ref.make<ReadonlyArray<EffectAcpSchema.SessionNotification>>(
    [],
  );
  const notificationSemaphore = yield* Semaphore.make(1);
  const terminationErrorRef = yield* Ref.make<Option.Option<EffectAcpErrors.AcpError>>(
    Option.none(),
  );
  const stoppingRef = yield* Ref.make(false);
  const terminationRecorded = yield* Deferred.make<void>();
  const stderrFailure = yield* Deferred.make<never, EffectAcpErrors.AcpError>();
  const stderrTailRef = yield* Ref.make("");
  const homeDirectory = yield* HostProcess.HomeDirectory;
  const stderrDrained = yield* Deferred.make<void>();
  const runtimeClosed = yield* Deferred.make<void>();
  const promptSerializationSemaphore = yield* Semaphore.make(1);
  const sessionLoadSemaphore = yield* Semaphore.make(1);
  const promptDispatchSemaphore = yield* Semaphore.make(1);
  const activePromptRef = yield* Ref.make<Option.Option<AcpActivePrompt>>(Option.none());
  const assistantUpdatesOpenRef = yield* Ref.make(true);
  const sessionLoadGateRef = yield* Ref.make<Option.Option<SessionLoadGate>>(Option.none());
  // When replay idle makes a loaded session usable first, the agent's real
  // session/load response is still pending; it is adopted once it arrives.
  const lateSessionLoadRef = yield* Ref.make<
    Option.Option<{
      readonly payload: EffectAcpSchema.LoadSessionRequest;
      readonly provisional: EffectAcpSchema.LoadSessionResponse;
      readonly response: Fiber.Fiber<
        Option.Option<EffectAcpSchema.LoadSessionResponse>,
        EffectAcpErrors.AcpError
      >;
    }>
  >(Option.none());
  // Counts mode, config, and model writes sent to the agent and the mode and
  // config notifications it sent back. A late session/load response predates
  // all of them, even a write still pending or a notification that left the
  // mode state unchanged.
  const sessionChangeCountRef = yield* Ref.make(0);
  return {
    options,
    random,
    spawner,
    hostPlatform,
    runtimeScope,
    eventQueue,
    modeStateRef,
    toolCallsRef,
    shownToolCallIds,
    assistantItemRuntimeId,
    assistantSegmentRef,
    configOptionsRef,
    initializeStateRef,
    startStateRef,
    startupMetadataRef,
    notificationSemaphore,
    terminationErrorRef,
    stoppingRef,
    terminationRecorded,
    stderrFailure,
    stderrTailRef,
    homeDirectory,
    stderrDrained,
    runtimeClosed,
    promptSerializationSemaphore,
    sessionLoadSemaphore,
    promptDispatchSemaphore,
    activePromptRef,
    assistantUpdatesOpenRef,
    sessionLoadGateRef,
    lateSessionLoadRef,
    sessionChangeCountRef,
  };
});

export type AcpRuntimeState = Effect.Success<ReturnType<typeof makeAcpRuntimeState>>;
