import type { SessionLabels } from "@mp-lb/simplcode-app";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

type Row = {
  readonly sessionId: string;
  readonly snoozedUntil: string | null;
  readonly archived: number;
};

/**
 * The app's labels for every session, stored in `app_session_labels` and
 * kept in memory so `labels` can follow them. A session with no labels has
 * no row. A session is snoozed or archived, never both.
 */
export const makeSessionLabels = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT session_id AS "sessionId", snoozed_until AS "snoozedUntil", archived
    FROM app_session_labels
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<SessionLabels>>(
    rows.map((row) => ({
      id: row.sessionId as SessionId,
      snoozedUntil: row.snoozedUntil,
      archived: row.archived === 1,
    })),
  );

  const write = (labels: SessionLabels) =>
    Effect.gen(function* () {
      const empty = labels.snoozedUntil === null && !labels.archived;
      const current = (yield* SubscriptionRef.get(all)).find(
        (other) => other.id === labels.id,
      );
      const unchanged = current
        ? current.snoozedUntil === labels.snoozedUntil &&
          current.archived === labels.archived
        : empty;
      if (unchanged) return;
      yield* empty
        ? sql`DELETE FROM app_session_labels WHERE session_id = ${labels.id}`
        : sql`
            INSERT INTO app_session_labels (session_id, snoozed_until, archived)
            VALUES (${labels.id}, ${labels.snoozedUntil}, ${labels.archived ? 1 : 0})
            ON CONFLICT (session_id) DO UPDATE SET
              snoozed_until = excluded.snoozed_until,
              archived = excluded.archived
          `;
      yield* SubscriptionRef.update(all, (current) => [
        ...current.filter((other) => other.id !== labels.id),
        ...(empty ? [] : [labels]),
      ]);
    }).pipe(Effect.orDie);

  return {
    changes: SubscriptionRef.changes(all),
    /** Snoozing a session unarchives it; a null `until` wakes it. */
    snooze: (id: SessionId, until: string | null) =>
      write({ id, snoozedUntil: until, archived: false }),
    /** Archiving or unarchiving a session wakes it. */
    archive: (id: SessionId, archived: boolean) =>
      write({ id, snoozedUntil: null, archived }),
  };
});

export type SessionLabelsStore = Effect.Success<typeof makeSessionLabels>;
