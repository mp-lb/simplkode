import { assert, describe, it } from "@effect/vitest";
import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";

import { runMigrations } from "../../persistence/Migrations.ts";
import { makeUsageLedger } from "./makeUsageLedger.ts";
import type { UsageTurn } from "./UsageTurn.ts";

const now = new Date(2026, 11, 8, 15, 0);
const at = (daysAgo: number, hour = 12) =>
  new Date(2026, 11, 8 - daysAgo, hour).toISOString();

const turn = (id: string, completedAt: string, output: number): UsageTurn => ({
  providerTurnId: id,
  provider: "claude",
  model: "claude-opus-5-5",
  completedAt,
  inputTokens: output * 10,
  cachedInputTokens: output * 5,
  outputTokens: output,
});

describe("makeUsageLedger", () => {
  it.effect("totals today and the last 7 and 30 days", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const ledger = yield* makeUsageLedger;
      yield* ledger.record(turn("today", at(0, 9), 1), 1);
      yield* ledger.record(turn("yesterday", at(1, 23), 10), 2);
      yield* ledger.record(turn("last-week", at(6, 0), 100), 3);
      yield* ledger.record(turn("last-month", at(29, 0), 1000), 4);
      yield* ledger.record(turn("too-old", at(30, 23), 10000), 5);

      const totals = yield* ledger.totals(now);
      assert.deepStrictEqual(totals.today, { inputTokens: 10, outputTokens: 1 });
      assert.deepStrictEqual(totals.week, { inputTokens: 1110, outputTokens: 111 });
      assert.deepStrictEqual(totals.month, { inputTokens: 11110, outputTokens: 1111 });
      assert.strictEqual(yield* ledger.cursor, 5);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("counts a turn once, as last reported", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const ledger = yield* makeUsageLedger;
      yield* ledger.record(turn("a", at(0), 5), 1);
      yield* ledger.record(turn("a", at(0), 7), 2);
      yield* ledger.advance(3);

      const totals = yield* ledger.totals(now);
      assert.deepStrictEqual(totals.today, { inputTokens: 70, outputTokens: 7 });
      assert.strictEqual(yield* ledger.cursor, 3);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );

  it.effect("reads zeros with nothing recorded", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const ledger = yield* makeUsageLedger;
      const zero = { inputTokens: 0, outputTokens: 0 };
      assert.deepStrictEqual(yield* ledger.totals(now), {
        today: zero,
        week: zero,
        month: zero,
      });
      assert.strictEqual(yield* ledger.cursor, 0);
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
