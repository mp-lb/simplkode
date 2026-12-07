import type { TokenUsage } from "@mp-lb/simplkode-sessions";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { makeUsageLedger } from "./makeUsageLedger.ts";
import { recordTokenUsage } from "./recordTokenUsage.ts";

export interface TokenUsageServiceShape {
  /** Tokens used today and over the last 7 and 30 days, re-sent as they change. */
  readonly watch: Stream.Stream<TokenUsage>;
}

/**
 * The server's one token usage ledger, recording turns in the background
 * for as long as the server runs.
 */
export class TokenUsageService extends Context.Service<
  TokenUsageService,
  TokenUsageServiceShape
>()("simplkode/sessions/usage/TokenUsageService") {}

export const layer = Layer.effect(
  TokenUsageService,
  Effect.gen(function* () {
    const ledger = yield* makeUsageLedger;
    const version = yield* SubscriptionRef.make(0);
    yield* recordTokenUsage(
      ledger,
      SubscriptionRef.update(version, (n) => n + 1),
    ).pipe(Effect.forkScoped);

    // Totals change as turns are recorded, and as days pass out of them.
    const watch = Stream.merge(
      SubscriptionRef.changes(version),
      Stream.tick("1 minute"),
    ).pipe(
      Stream.mapEffect(() =>
        ledger.totals(new Date()).pipe(Effect.orDie),
      ),
      Stream.changesWith<TokenUsage>(Equal.equals),
    );

    return TokenUsageService.of({ watch });
  }),
);
