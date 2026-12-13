import { assert, describe, it } from "@effect/vitest";
import type { Lock } from "@mp-lb/simplkode-app";
import { SessionId } from "@mp-lb/simplkode-sessions";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import { runMigrations } from "../../persistence/Migrations.ts";
import { makeLocks } from "./makeLocks.ts";
import { makeLockStore } from "./makeLockStore.ts";

const a = SessionId.make("a");
const b = SessionId.make("b");
const c = SessionId.make("c");

const withLocks = <A, E>(
  body: (
    locks: ReturnType<typeof makeLocks>,
    handedTo: Array<string>,
  ) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const handedTo: Array<string> = [];
    const store = yield* makeLockStore;
    const locks = makeLocks(store, (sessionId, lock: Lock) =>
      Effect.sync(() => {
        handedTo.push(`${sessionId}:${lock.name}`);
      }),
    );
    return yield* body(locks, handedTo);
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

const queueOf = (locks: ReturnType<typeof makeLocks>) =>
  Effect.map(locks.current, ([lock]) => ({
    holder: lock?.holder?.sessionId ?? null,
    queue: lock?.queue.map((claim) => claim.sessionId) ?? [],
  }));

describe("locks", () => {
  it.effect(
    "hands the lock to the first in line, and wakes it, as each releases",
    () =>
      withLocks((locks, handedTo) =>
        Effect.gen(function* () {
          assert.isTrue(yield* locks.create("fleet-changes", "Fleet changes"));
          assert.isFalse(yield* locks.create("fleet-changes", "Again"));
          assert.isNull(yield* locks.request("nope", a, ""));

          assert.deepEqual(yield* locks.request("fleet-changes", a, "tags"), {
            kind: "held",
          });
          assert.deepEqual(yield* locks.request("fleet-changes", b, ""), {
            kind: "queued",
            place: 1,
          });
          assert.deepEqual(yield* locks.request("fleet-changes", c, ""), {
            kind: "queued",
            place: 2,
          });
          // Asking again changes nothing.
          assert.deepEqual(yield* locks.request("fleet-changes", b, ""), {
            kind: "queued",
            place: 1,
          });

          yield* locks.release("fleet-changes", a);
          assert.deepEqual(yield* queueOf(locks), { holder: b, queue: [c] });
          assert.deepEqual(handedTo, ["b:fleet-changes"]);

          // Leaving the queue hands nothing over.
          yield* locks.release("fleet-changes", c);
          yield* locks.release("fleet-changes", b);
          assert.deepEqual(yield* queueOf(locks), { holder: null, queue: [] });
          assert.deepEqual(handedTo, ["b:fleet-changes"]);
        }),
      ),
  );

  it.effect(
    "lets the user reorder the queue, release the holder, and delete idle locks",
    () =>
      withLocks((locks, handedTo) =>
        Effect.gen(function* () {
          yield* locks.create("staging", "The shared staging environment");
          yield* locks.request("staging", a, "");
          yield* locks.request("staging", b, "");
          yield* locks.request("staging", c, "");
          yield* locks.reorder("staging", [c]);
          assert.deepEqual(yield* queueOf(locks), { holder: a, queue: [c, b] });

          assert.isFalse(yield* locks.remove("staging"));
          yield* locks.release("staging", a);
          assert.deepEqual(handedTo, ["c:staging"]);
          // Releasing again, as a retried call does, hands nothing more over.
          yield* locks.release("staging", a);
          assert.deepEqual(handedTo, ["c:staging"]);
          yield* locks.release("staging", c);
          yield* locks.release("staging", b);
          assert.deepEqual(yield* queueOf(locks), { holder: null, queue: [] });
          assert.isTrue(yield* locks.remove("staging"));
          assert.deepEqual(yield* locks.current, []);
        }),
      ),
  );

  it.effect(
    "releases every claim of an archived chat, handing its locks on",
    () =>
      withLocks((locks, handedTo) =>
        Effect.gen(function* () {
          yield* locks.create("one", "One");
          yield* locks.create("two", "Two");
          yield* locks.request("one", a, "");
          yield* locks.request("one", b, "");
          yield* locks.request("two", c, "");
          yield* locks.request("two", a, "");
          yield* locks.releaseAll(a);
          const [one, two] = yield* locks.current;
          assert.strictEqual(one?.holder?.sessionId, b);
          assert.strictEqual(two?.holder?.sessionId, c);
          assert.deepEqual(two?.queue, []);
          assert.deepEqual(handedTo, ["b:one"]);
        }),
      ),
  );

  it.effect("keeps locks across restarts", () =>
    Effect.gen(function* () {
      yield* runMigrations();
      const first = makeLocks(yield* makeLockStore, () => Effect.void);
      yield* first.create("staging", "Staging");
      yield* first.request("staging", a, "deploy");
      const again = makeLocks(yield* makeLockStore, () => Effect.void);
      const [lock] = yield* again.current;
      assert.strictEqual(lock?.holder?.sessionId, a);
      assert.strictEqual(lock?.holder?.note, "deploy");
    }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
