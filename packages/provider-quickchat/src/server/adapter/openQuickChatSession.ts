import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ProviderSession,
  type ProviderTurnId,
} from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ModelApi } from "../../api/ModelApi.ts";
import type { ApiKeyStore } from "../apiKeyStore.ts";
import { answerStream } from "./answerStream.ts";
import { QuickChatCapabilities } from "./capabilities.ts";
import { makeReplyTurn } from "./makeReplyTurn.ts";
import { providerThreadFor } from "./providerThreadFor.ts";
import { replyFailure } from "./replyFailure.ts";
import { runReply } from "./runReply.ts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";

/** How long Stop waits for a reply to end before saying so. */
const STOP_TIMEOUT = "10 seconds";

interface RunningReply {
  readonly stop: Deferred.Deferred<void>;
  readonly done: Deferred.Deferred<void>;
}

/**
 * One quick chat session: no process, no native state. Each turn sends the
 * thread's conversation (which the engine passes, as the session asks for
 * it) and the new message to the model API and streams the reply as an
 * assistant message. Stop aborts the request and keeps what arrived.
 */
export const openQuickChatSession = Effect.fnUntraced(function* (input: {
  readonly api: ModelApi;
  readonly instanceId: string;
  readonly keys: ApiKeyStore;
  readonly defaultCwd: string;
  readonly session: ProviderAdapter.ProviderAdapterOpenSessionInput;
}) {
  const { api, keys, session } = input;
  const driver = ProviderDriverKind.make(api.id);
  const instanceId = ProviderInstanceId.make(input.instanceId);
  const providerSessionId = session.providerSessionId;
  const scope = yield* Effect.scope;
  const events = yield* Queue.unbounded<ProviderAdapter.ProviderAdapterEvent>();

  const emit = (event: ProviderAdapter.ProviderAdapterEvent) =>
    Queue.offer(events, event).pipe(Effect.asVoid);

  const running = new Map<ProviderTurnId, RunningReply>();
  const now = yield* DateTime.now;

  const providerSession: ProviderSession = {
    id: providerSessionId,
    driver,
    providerInstanceId: instanceId,
    status: "ready",
    cwd: session.runtimePolicy.cwd ?? input.defaultCwd,
    model: session.modelSelection.model,
    capabilities: QuickChatCapabilities,
    createdAt: now,
    updatedAt: now,
    lastError: null,
  };

  const unsupported = (detail: string) =>
    Effect.fail(
      new ProviderAdapter.ProviderAdapterProtocolError({ driver, detail }),
    );

  const runtime: ProviderAdapter.ProviderAdapterSessionRuntime = {
    instanceId,
    driver,
    providerSessionId,
    providerSession,
    events: Stream.fromQueue(events),
    wantsConversationHistory: true,
    ensureThread: (threadInput) =>
      DateTime.now.pipe(
        Effect.map((now) =>
          providerThreadFor({
            driver,
            instanceId,
            providerSessionId,
            threadId: threadInput.threadId,
            existing: threadInput.existingProviderThread,
            now,
          }),
        ),
      ),
    resumeThread: ({ providerThread }) =>
      DateTime.now.pipe(
        Effect.map((now) => ({
          ...providerThread,
          providerSessionId,
          status: "idle" as const,
          updatedAt: now,
        })),
      ),
    startTurn: (turnInput) =>
      Effect.gen(function* () {
        const turn = makeReplyTurn({
          driver,
          providerSessionId,
          turn: turnInput,
          startedAt: yield* DateTime.now,
        });

        const key = yield* keys.get;

        const reply: RunningReply = {
          stop: yield* Deferred.make<void>(),
          done: yield* Deferred.make<void>(),
        };

        const controller = new AbortController();
        running.set(turn.providerTurnId, reply);
        yield* runReply({
          turn,
          answer: answerStream({
            api,
            key,
            turn: turnInput,
            signal: controller.signal,
          }),
          stopped: Deferred.await(reply.stop),
          emit,
          describeFailure: (error) => replyFailure(api.name, error),
          emptyAnswer: makeProviderFailure({
            message: `${api.name} gave an empty answer. Try again.`,
            class: "provider_error",
          }),
        }).pipe(
          Effect.ensuring(
            Effect.suspend(() => {
              controller.abort();
              running.delete(turn.providerTurnId);
              return Deferred.succeed(reply.done, undefined);
            }),
          ),
          Effect.forkIn(scope),
        );
      }),
    steerTurn: ({ providerThread }) =>
      Effect.fail(
        new ProviderAdapter.ProviderAdapterSteerRunUnsupportedError({
          driver,
          providerThreadId: providerThread.id,
        }),
      ),
    interruptTurn: ({ providerThread, providerTurnId }) =>
      Effect.gen(function* () {
        const reply = running.get(providerTurnId);
        if (reply === undefined) return;
        yield* Deferred.succeed(reply.stop, undefined);
        yield* Deferred.await(reply.done).pipe(
          Effect.timeoutOrElse({
            duration: STOP_TIMEOUT,
            orElse: () =>
              Effect.fail(
                new ProviderAdapter.ProviderAdapterInterruptTimeoutError({
                  driver,
                  providerThreadId: providerThread.id,
                  providerTurnId,
                  timeoutMs: 10_000,
                }),
              ),
          }),
        );
      }),
    respondToRuntimeRequest: () => unsupported("quick chats ask no questions"),
    rollbackThread: () => unsupported("quick chats can't be rolled back"),
  };

  return runtime;
});
