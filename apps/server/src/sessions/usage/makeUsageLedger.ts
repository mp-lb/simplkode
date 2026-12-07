import type { TokenCounts, TokenUsage } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import type { UsageTurn } from "./UsageTurn.ts";
import { usageWindows } from "./usageWindows.ts";

interface TotalsRow {
  readonly todayInput: number | null;
  readonly todayOutput: number | null;
  readonly weekInput: number | null;
  readonly weekOutput: number | null;
  readonly monthInput: number | null;
  readonly monthOutput: number | null;
}

const counts = (input: number | null, output: number | null): TokenCounts => ({
  inputTokens: input ?? 0,
  outputTokens: output ?? 0,
});

/**
 * The token usage ledger: one row per provider turn in `token_usage_turns`
 * (by provider and model, kept when chats are deleted), and the event log
 * sequence it has read through, so it carries on from there after a restart.
 */
export const makeUsageLedger = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const advance = (sequence: number) => sql`
    INSERT INTO token_usage_cursor (id, sequence) VALUES (1, ${sequence})
    ON CONFLICT (id) DO UPDATE SET sequence = excluded.sequence
  `;

  return {
    /** The last event log sequence read, or 0 before any. */
    cursor: sql<{ readonly sequence: number }>`
      SELECT sequence FROM token_usage_cursor WHERE id = 1
    `.pipe(Effect.map((rows) => rows[0]?.sequence ?? 0)),
    /** Moves the cursor on past an event that had nothing to count. */
    advance: (sequence: number) => advance(sequence).pipe(Effect.asVoid),
    /** Records a turn's usage (replacing what it reported before) as read at `sequence`. */
    record: (turn: UsageTurn, sequence: number) =>
      sql
        .withTransaction(
          Effect.gen(function* () {
            yield* sql`
              INSERT INTO token_usage_turns (
                provider_turn_id, provider, model, completed_at,
                input_tokens, cached_input_tokens, output_tokens
              )
              VALUES (
                ${turn.providerTurnId}, ${turn.provider}, ${turn.model},
                ${turn.completedAt}, ${turn.inputTokens},
                ${turn.cachedInputTokens}, ${turn.outputTokens}
              )
              ON CONFLICT (provider_turn_id) DO UPDATE SET
                provider = excluded.provider,
                model = excluded.model,
                completed_at = excluded.completed_at,
                input_tokens = excluded.input_tokens,
                cached_input_tokens = excluded.cached_input_tokens,
                output_tokens = excluded.output_tokens
            `;
            yield* advance(sequence);
          }),
        )
        .pipe(Effect.asVoid),
    /** Tokens used today and over the last 7 and 30 days, as of `now`. */
    totals: (now: Date) =>
      Effect.gen(function* () {
        const { today, week, month } = usageWindows(now);
        const rows = yield* sql<TotalsRow>`
          SELECT
            SUM(CASE WHEN completed_at >= ${today} THEN input_tokens END) AS "todayInput",
            SUM(CASE WHEN completed_at >= ${today} THEN output_tokens END) AS "todayOutput",
            SUM(CASE WHEN completed_at >= ${week} THEN input_tokens END) AS "weekInput",
            SUM(CASE WHEN completed_at >= ${week} THEN output_tokens END) AS "weekOutput",
            SUM(input_tokens) AS "monthInput",
            SUM(output_tokens) AS "monthOutput"
          FROM token_usage_turns
          WHERE completed_at >= ${month}
        `;
        const row = rows[0];
        return {
          today: counts(row?.todayInput ?? null, row?.todayOutput ?? null),
          week: counts(row?.weekInput ?? null, row?.weekOutput ?? null),
          month: counts(row?.monthInput ?? null, row?.monthOutput ?? null),
        } satisfies TokenUsage;
      }),
  };
});

export type UsageLedger = Effect.Success<typeof makeUsageLedger>;
