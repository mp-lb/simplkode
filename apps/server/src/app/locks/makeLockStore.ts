import { Lock, type LockName } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

const LockJson = Schema.fromJsonString(Lock);

const byName = (locks: ReadonlyArray<Lock>) =>
  [...locks].sort((a, b) => a.name.localeCompare(b.name));

/**
 * Every lock, one row of `app_locks` each, kept in memory so clients can
 * follow them. Changes go one at a time, so two agents asking for a free
 * lock at once can't both get it. Unreadable rows are left out.
 */
export const makeLockStore = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ readonly lockJson: string }>`
    SELECT lock_json AS "lockJson" FROM app_locks
  `;
  const all = yield* SubscriptionRef.make<ReadonlyArray<Lock>>(
    byName(
      rows.flatMap((row) =>
        Option.toArray(Schema.decodeUnknownOption(LockJson)(row.lockJson)),
      ),
    ),
  );
  const permit = yield* Semaphore.make(1);

  /**
   * Changes one lock (or makes it, from none): `change` gives the lock it
   * becomes, or null to delete it, and what to answer.
   */
  const change = <A>(
    name: LockName,
    change: (lock: Lock | undefined) => {
      readonly lock: Lock | null | undefined;
      readonly result: A;
    },
  ) =>
    Effect.gen(function* () {
      const locks = yield* SubscriptionRef.get(all);
      const before = locks.find((lock) => lock.name === name);
      const { lock, result } = change(before);
      if (lock === undefined || lock === before) return result;
      if (lock === null) yield* sql`DELETE FROM app_locks WHERE name = ${name}`;
      else
        yield* sql`
          INSERT INTO app_locks (name, lock_json)
          VALUES (${name}, ${Schema.encodeSync(LockJson)(lock)})
          ON CONFLICT (name) DO UPDATE SET lock_json = excluded.lock_json
        `;
      const others = locks.filter((other) => other.name !== name);
      yield* SubscriptionRef.set(
        all,
        byName(lock === null ? others : [...others, lock]),
      );
      return result;
    }).pipe(permit.withPermits(1), Effect.orDie);

  return {
    changes: SubscriptionRef.changes(all),
    current: SubscriptionRef.get(all),
    change,
  };
});

export type LockStore = Effect.Success<typeof makeLockStore>;
