import { describe, expect, it } from "@effect/vitest";
import type { ProviderFailure } from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type {
  ProviderAdapterEvent,
  ProviderAdapterTurnInput,
} from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ReplyTurn } from "./ReplyTurn.ts";
import { runReply } from "./runReply.ts";

const turn: ReplyTurn = {
  driver: "openai",
  providerSessionId: "session-1",
  input: {
    threadId: "thread-1",
    runId: "run-1",
    runOrdinal: 1,
    providerTurnOrdinal: 1,
    attemptId: "attempt-1",
    rootNodeId: "node-root",
    providerThread: { id: "provider-thread-1", firstRunOrdinal: null },
    modelSelection: { model: "gpt-5" },
  } as unknown as ProviderAdapterTurnInput,
  providerTurnId: "provider-turn-1",
  nativeItemId: "thread-1:attempt-1:reply",
  startedAt: DateTime.makeUnsafe(0),
} as unknown as ReplyTurn;

const failure = (message: string): ProviderFailure =>
  ({ kind: "provider_error", message }) as unknown as ProviderFailure;

const run = (
  answer: Stream.Stream<string, unknown>,
  stopped: Effect.Effect<void> = Effect.never,
) =>
  Effect.gen(function* () {
    const events: Array<ProviderAdapterEvent> = [];

    const outcome = yield* runReply({
      turn,
      answer,
      stopped,
      emit: (event) => Effect.sync(() => void events.push(event)),
      describeFailure: (error) =>
        failure(error instanceof Error ? error.message : String(error)),
      emptyAnswer: failure("No answer."),
    });

    return { outcome, events };
  });

const lastMessage = (events: ReadonlyArray<ProviderAdapterEvent>) =>
  events.findLast((event) => event.type === "message.updated");

const terminal = (events: ReadonlyArray<ProviderAdapterEvent>) =>
  events.find((event) => event.type === "turn.terminal");

describe("runReply", () => {
  it.live("streams the answer as an assistant message and completes", () =>
    Effect.gen(function* () {
      const { outcome, events } = yield* run(
        Stream.make("Hel", "lo", " there"),
      );

      expect(outcome).toEqual({ status: "completed" });
      expect(events[0]).toMatchObject({
        type: "provider_turn.updated",
        providerTurn: { status: "running" },
      });

      expect(lastMessage(events)).toMatchObject({
        message: { role: "assistant", text: "Hello there", streaming: false },
      });

      expect(
        events.findLast((event) => event.type === "turn_item.updated"),
      ).toMatchObject({
        turnItem: {
          type: "assistant_message",
          text: "Hello there",
          ordinal: 101,
        },
      });

      expect(terminal(events)).toMatchObject({
        status: "completed",
        failure: null,
      });

      expect(events.at(-1)?.type).toBe("turn.terminal");
    }),
  );

  it.live("keeps the text so far when interrupted", () =>
    Effect.gen(function* () {
      const { outcome, events } = yield* run(
        Stream.concat(Stream.make("Partial"), Stream.never),
        Effect.sleep("200 millis"),
      );

      expect(outcome).toEqual({ status: "interrupted" });
      expect(lastMessage(events)).toMatchObject({
        message: { text: "Partial", streaming: false },
      });

      expect(terminal(events)).toMatchObject({ status: "interrupted" });
    }),
  );

  it.live("fails the turn with the API's error", () =>
    Effect.gen(function* () {
      const { outcome, events } = yield* run(
        Stream.concat(
          Stream.make("Half"),
          Stream.fail(new Error("Rate limited.")),
        ),
      );

      expect(outcome).toMatchObject({
        status: "failed",
        failure: { message: "Rate limited." },
      });

      expect(terminal(events)).toMatchObject({
        status: "failed",
        failureItemOrdinal: 102,
        failure: { message: "Rate limited." },
      });
    }),
  );

  it.live("fails the turn when the model gives no answer", () =>
    Effect.gen(function* () {
      const { outcome, events } = yield* run(Stream.empty);
      expect(outcome).toMatchObject({
        status: "failed",
        failure: { message: "No answer." },
      });

      expect(lastMessage(events)).toBeUndefined();
    }),
  );
});
