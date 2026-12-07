import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import * as OrchestrationEventStore from "../../persistence/OrchestrationEventStore.ts";
import type { UsageLedger } from "./makeUsageLedger.ts";
import { readTurnProvider } from "./readTurnProvider.ts";
import { toUsageTurn } from "./toUsageTurn.ts";

/**
 * Follows the engine's event log from where the ledger left off (from the
 * start the first time, so earlier turns count too), recording each
 * provider turn's usage as it's reported and calling `recorded` after.
 * Runs until interrupted, starting over from the cursor if reading fails.
 */
export const recordTokenUsage = (
  ledger: UsageLedger,
  recorded: Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const events = yield* OrchestrationEventStore.OrchestrationEventStore;
    yield* Stream.runForEach(
      events.streamProjectedApplicationEvents({
        afterSequence: yield* ledger.cursor,
        project: (stored) => stored,
        filter: (stored) => stored.event.type === "provider-turn.updated",
      }),
      (stored) =>
        Effect.gen(function* () {
          if (stored.event.type !== "provider-turn.updated") return;
          const turn = stored.event.payload;
          const usage = toUsageTurn(
            turn,
            yield* readTurnProvider(turn.providerThreadId),
          );
          if (usage === null) return yield* ledger.advance(stored.sequence);
          yield* ledger.record(usage, stored.sequence);
          yield* recorded;
        }),
    );
  }).pipe(
    Effect.tapCause((cause) =>
      Effect.logWarning("Token usage recording failed; retrying", cause),
    ),
    Effect.retry(
      Schedule.exponential("1 second").pipe(
        Schedule.modifyDelay(({ duration }) =>
          Effect.succeed(Duration.min(duration, Duration.minutes(1))),
        ),
      ),
    ),
  );
