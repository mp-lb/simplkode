import type { SessionLabels } from "@mp-lb/simplcode-app";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

type Row = {
  readonly sessionId: string;
  readonly snoozedUntil: string | null;
  readonly settled: number;
};

/**
 * The app's labels for every session, stored in `app_session_labels` and
 * kept in memory so `labels` can follow them. A session with no labels has
 * no row.
 */
export const makeSessionLabels = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT session_id AS "sessionId", snoozed_until AS "snoozedUntil", settled
    FROM app_session_labels
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<SessionLabels>>(
    rows.map((row) => ({
      id: row.sessionId as SessionId,
      snoozedUntil: row.snoozedUntil,
      settled: row.settled === 1,
    })),
  );

  const write = (labels: SessionLabels) =>
    Effect.gen(function* () {
      const empty = labels.snoozedUntil === null && !labels.settled;
      const current = (yield* SubscriptionRef.get(all)).find(
        (other) => other.id === labels.id,
      );
      const unchanged = current
        ? current.snoozedUntil === labels.snoozedUntil &&
          current.settled === labels.settled
        : empty;
      if (unchanged) return;
      yield* empty
        ? sql`DELETE FROM app_session_labels WHERE session_id = ${labels.id}`
        : sql`
            INSERT INTO app_session_labels (session_id, snoozed_until, settled)
            VALUES (${labels.id}, ${labels.snoozedUntil}, ${labels.settled ? 1 : 0})
            ON CONFLICT (session_id) DO UPDATE SET
              snoozed_until = excluded.snoozed_until,
              settled = excluded.settled
          `;
      yield* SubscriptionRef.update(all, (current) => [
        ...current.filter((other) => other.id !== labels.id),
        ...(empty ? [] : [labels]),
      ]);
    }).pipe(Effect.orDie);

  return {
    changes: SubscriptionRef.changes(all),
    /** Snoozing a session unsettles it; a null `until` wakes it. */
    snooze: (id: SessionId, until: string | null) =>
      write({ id, snoozedUntil: until, settled: false }),
    /** Settling a session wakes it. */
    settle: (id: SessionId, settled: boolean) =>
      write({ id, snoozedUntil: null, settled }),
  };
});

export type SessionLabelsStore = Effect.Success<typeof makeSessionLabels>;
