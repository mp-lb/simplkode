import { assert, describe, it } from "@effect/vitest";
import type { SessionId } from "@mp-lb/simplcode-sessions";
import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import { runMigrations } from "../persistence/Migrations.ts";
import { makeSessionLabels } from "./makeSessionLabels.ts";

const runWithStore = <A, E, R>(
  use: (store: Effect.Success<typeof makeSessionLabels>) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const store = yield* makeSessionLabels;
    return yield* use(store);
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

describe("makeSessionLabels", () => {
  it.effect("records archivedAt when archived and clears it when unarchived", () =>
    runWithStore((store) =>
      Effect.gen(function* () {
        const id = "s1" as SessionId;

        yield* store.archive(id, true);
        const archived = (yield* store.current).find((l) => l.id === id);
        assert.isDefined(archived);
        assert.isTrue(archived.archived);
        assert.isString(archived.archivedAt);

        const firstArchivedAt = archived.archivedAt;
        // Archiving an already-archived session keeps its original archive date.
        yield* store.archive(id, true);
        const archivedAgain = (yield* store.current).find((l) => l.id === id);
        assert.strictEqual(archivedAgain?.archivedAt, firstArchivedAt);

        // Reloading from SQLite preserves archivedAt.
        const reloaded = yield* makeSessionLabels;
        const fromDb = (yield* reloaded.current).find((l) => l.id === id);
        assert.strictEqual(fromDb?.archivedAt, firstArchivedAt);

        yield* store.archive(id, false);
        assert.isUndefined((yield* store.current).find((l) => l.id === id));
      }),
    ),
  );

  it.effect("clears archivedAt when snoozed or pinned", () =>
    runWithStore((store) =>
      Effect.gen(function* () {
        const id = "s2" as SessionId;

        yield* store.archive(id, true);
        yield* store.snooze(id, "2026-12-06T09:00:00.000Z");
        const snoozed = (yield* store.current).find((l) => l.id === id);
        assert.isFalse(snoozed?.archived);
        assert.isNull(snoozed?.archivedAt);

        yield* store.archive(id, true);
        yield* store.pin(id, true);
        const pinned = (yield* store.current).find((l) => l.id === id);
        assert.isFalse(pinned?.archived);
        assert.isNull(pinned?.archivedAt);
      }),
    ),
  );
});
