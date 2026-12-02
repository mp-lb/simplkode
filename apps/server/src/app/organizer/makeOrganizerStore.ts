import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as SqlClient from "effect/sql/SqlClient";

/** The organizer's progress on one session. */
export interface OrganizerProgress {
  /** Whether it has labelled the session (or given up); it never touches it again. */
  readonly done: boolean;
  /** The session's title when first seen: a different one means the user renamed it. */
  readonly firstTitle: string;
  /** How many of the user's prompts it has already read, so it waits for the next. */
  readonly promptsSeen: number;
}

type Row = {
  readonly sessionId: string;
  readonly done: number;
  readonly firstTitle: string;
  readonly promptsSeen: number;
};

/**
 * The organizer's progress on each session, in `app_organizer` and kept in
 * memory, and when it started (`app_organizer_start`).
 */
export const makeOrganizerStore = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [start] = yield* sql<{ readonly startedAt: string }>`
    SELECT started_at AS "startedAt" FROM app_organizer_start WHERE id = 1
  `;
  const rows = yield* sql<Row>`
    SELECT session_id AS "sessionId", done, first_title AS "firstTitle",
      prompts_seen AS "promptsSeen"
    FROM app_organizer
  `;
  const progress = yield* Ref.make(
    new Map<string, OrganizerProgress>(
      rows.map((row) => [
        row.sessionId,
        {
          done: row.done === 1,
          firstTitle: row.firstTitle,
          promptsSeen: row.promptsSeen,
        },
      ]),
    ),
  );

  const save = (id: SessionId, next: OrganizerProgress) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO app_organizer (session_id, done, first_title, prompts_seen)
        VALUES (${id}, ${next.done ? 1 : 0}, ${next.firstTitle}, ${next.promptsSeen})
        ON CONFLICT (session_id) DO UPDATE SET
          done = excluded.done,
          prompts_seen = excluded.prompts_seen
      `;
      yield* Ref.update(progress, (all) => new Map(all).set(id, next));
      return next;
    }).pipe(Effect.orDie);

  return {
    /** When the organizer started; it leaves sessions created before then alone. */
    startedAt: start?.startedAt ?? new Date(0).toISOString(),
    /** Whether the organizer has finished with a session. */
    isDone: (id: SessionId) =>
      Ref.get(progress).pipe(Effect.map((all) => all.get(id)?.done === true)),
    /** The progress on a session, first recording `title` as its first title if it's new. */
    track: (id: SessionId, title: string) =>
      Effect.flatMap(Ref.get(progress), (all) => {
        const known = all.get(id);
        return known === undefined
          ? save(id, { done: false, firstTitle: title, promptsSeen: 0 })
          : Effect.succeed(known);
      }),
    /** Records how many prompts it has read, and whether it's done with the session. */
    record: (id: SessionId, progressNow: OrganizerProgress) =>
      save(id, progressNow),
  };
});

export type OrganizerStore = Effect.Success<typeof makeOrganizerStore>;
