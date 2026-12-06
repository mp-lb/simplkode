import type { ProviderFailure } from "@mp-lb/simplcode-contracts";
import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Stream from "effect/Stream";
import type { ProviderAdapterEvent } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { endEvents } from "./endEvents.ts";
import type { ReplyOutcome } from "./ReplyOutcome.ts";
import { replyEvents } from "./replyEvents.ts";
import type { ReplyTurn } from "./ReplyTurn.ts";
import { turnEvent } from "./turnEvent.ts";

/** How often the reply's text is sent on while it arrives. */
const FLUSH_INTERVAL = "50 millis";

/**
 * Runs one turn's reply: reports the turn running, sends the answer's text
 * on as it arrives (at most every 50 ms), and ends the turn completed,
 * interrupted (once `stopped` completes, keeping the text so far) or failed
 * (the API's error, or no answer at all). Gives how it ended.
 */
export const runReply = Effect.fnUntraced(function* (input: {
  readonly turn: ReplyTurn;
  readonly answer: Stream.Stream<string, unknown>;
  readonly stopped: Effect.Effect<void>;
  readonly emit: (event: ProviderAdapterEvent) => Effect.Effect<void>;
  readonly describeFailure: (error: unknown) => ProviderFailure;
  readonly emptyAnswer: ProviderFailure;
}) {
  const { turn, emit } = input;

  const emitAll = (events: ReadonlyArray<ProviderAdapterEvent>) =>
    Effect.forEach(events, emit, { discard: true });

  yield* emit(turnEvent(turn, "running", null));
  let text = "";

  const streamed = input.answer.pipe(
    Stream.groupedWithin(1024, FLUSH_INTERVAL),
    Stream.runForEach((chunks) =>
      Effect.gen(function* () {
        const added = chunks.join("");
        if (added === "") return;
        text += added;
        yield* emitAll(replyEvents(turn, text, "running", yield* DateTime.now));
      }),
    ),
  );

  const ended = yield* Effect.raceFirst(
    Effect.exit(streamed).pipe(
      Effect.map((exit) => ({ stopped: false as const, exit })),
    ),
    input.stopped.pipe(Effect.as({ stopped: true as const })),
  );

  const outcome: ReplyOutcome = ended.stopped
    ? { status: "interrupted" }
    : Exit.isFailure(ended.exit)
      ? {
          status: "failed",
          failure: input.describeFailure(Cause.squash(ended.exit.cause)),
        }
      : text === ""
        ? { status: "failed", failure: input.emptyAnswer }
        : { status: "completed" };

  const now = yield* DateTime.now;
  if (text !== "") yield* emitAll(replyEvents(turn, text, outcome.status, now));
  yield* emitAll(endEvents(turn, outcome, now));
  return outcome;
});
