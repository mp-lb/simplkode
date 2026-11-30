import type { SessionLabels } from "@mp-lb/simplcode-app";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

type Row = {
  readonly sessionId: string;
  readonly snoozedUntil: string | null;
  readonly archived: number;
  readonly pinnedAt: string | null;
};

const none = (id: SessionId): SessionLabels => ({
  id,
  snoozedUntil: null,
  archived: false,
  pinnedAt: null,
});

/**
 * The app's labels for every session, stored in `app_session_labels` and
 * kept in memory so `labels` can follow them. A session with no labels has
 * no row. A session is snoozed, archived or pinned, at most one of them.
 */
export const makeSessionLabels = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<Row>`
    SELECT session_id AS "sessionId", snoozed_until AS "snoozedUntil", archived,
      pinned_at AS "pinnedAt"
    FROM app_session_labels
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<SessionLabels>>(
    rows.map((row) => ({
      id: row.sessionId as SessionId,
      snoozedUntil: row.snoozedUntil,
      archived: row.archived === 1,
      pinnedAt: row.pinnedAt,
    })),
  );

  /** Applies `change` to a session's current labels and stores the result. */
  const update = (
    id: SessionId,
    change: (current: SessionLabels) => SessionLabels,
  ) =>
    Effect.gen(function* () {
      const current =
        (yield* SubscriptionRef.get(all)).find((other) => other.id === id) ??
        none(id);
      const labels = change(current);
      const empty =
        labels.snoozedUntil === null &&
        !labels.archived &&
        labels.pinnedAt === null;
      if (
        current.snoozedUntil === labels.snoozedUntil &&
        current.archived === labels.archived &&
        current.pinnedAt === labels.pinnedAt
      )
        return;
      yield* empty
        ? sql`DELETE FROM app_session_labels WHERE session_id = ${id}`
        : sql`
            INSERT INTO app_session_labels (session_id, snoozed_until, archived, pinned_at)
            VALUES (
              ${id},
              ${labels.snoozedUntil},
              ${labels.archived ? 1 : 0},
              ${labels.pinnedAt}
            )
            ON CONFLICT (session_id) DO UPDATE SET
              snoozed_until = excluded.snoozed_until,
              archived = excluded.archived,
              pinned_at = excluded.pinned_at
          `;
      yield* SubscriptionRef.update(all, (labelsNow) => [
        ...labelsNow.filter((other) => other.id !== id),
        ...(empty ? [] : [labels]),
      ]);
    }).pipe(Effect.orDie);

  return {
    changes: SubscriptionRef.changes(all),
    /** Snoozing a session unarchives and unpins it; a null `until` wakes it. */
    snooze: (id: SessionId, until: string | null) =>
      update(id, (current) =>
        until === null
          ? { ...current, snoozedUntil: null }
          : { id, snoozedUntil: until, archived: false, pinnedAt: null },
      ),
    /** Archiving or unarchiving a session wakes it; archiving also unpins it. */
    archive: (id: SessionId, archived: boolean) =>
      update(id, (current) =>
        archived
          ? { id, snoozedUntil: null, archived: true, pinnedAt: null }
          : { ...current, snoozedUntil: null, archived: false },
      ),
    /** Pinning a session wakes and unarchives it; pinning again keeps its place. */
    pin: (id: SessionId, pinned: boolean) =>
      update(id, (current) =>
        pinned
          ? {
              id,
              snoozedUntil: null,
              archived: false,
              pinnedAt: current.pinnedAt ?? new Date().toISOString(),
            }
          : { ...current, pinnedAt: null },
      ),
  };
});

export type SessionLabelsStore = Effect.Success<typeof makeSessionLabels>;
