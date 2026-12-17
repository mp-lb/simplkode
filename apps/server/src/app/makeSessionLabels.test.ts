import { assert, describe, it } from "@effect/vitest";
import { NOTES_MAX_LENGTH } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import { runMigrations } from "../persistence/Migrations.ts";
import { makeSessionLabels } from "./makeSessionLabels.ts";

const runWithStore = <A, E, R>(
  use: (
    store: Effect.Success<typeof makeSessionLabels>,
  ) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const store = yield* makeSessionLabels;
    return yield* use(store);
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

describe("makeSessionLabels", () => {
  it.effect(
    "keeps the draft creator when other labels are cleared and the store reopens",
    () =>
      runWithStore((store) =>
        Effect.gen(function* () {
          const id = "started" as SessionId;
          const creator = "creator" as SessionId;
          yield* store.setDraftCreator(id, creator);
          yield* store.setNotes(id, "notes");
          yield* store.setNotes(id, "");
          const reopened = yield* makeSessionLabels;
          assert.strictEqual((yield* reopened.current)[0]?.draftedBy, creator);
        }),
      ),
  );

  it.effect("cuts notes off at the limit and clears blank ones", () =>
    runWithStore((store) =>
      Effect.gen(function* () {
        const id = "s1" as SessionId;

        yield* store.setNotes(id, "x".repeat(NOTES_MAX_LENGTH + 50));
        const long = (yield* store.current).find((l) => l.id === id);
        assert.strictEqual(long?.notes.length, NOTES_MAX_LENGTH);

        yield* store.setNotes(id, "   ");
        assert.isUndefined((yield* store.current).find((l) => l.id === id));
      }),
    ),
  );

  it.effect(
    "records archivedAt when archived and clears it when unarchived",
    () =>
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

  it.effect(
    "keeps a snooze note past waking, until the next snooze or archiving",
    () =>
      runWithStore((store) =>
        Effect.gen(function* () {
          const id = "s3" as SessionId;
          const note = () =>
            Effect.map(
              store.current,
              (all) => all.find((l) => l.id === id)?.snoozeNote,
            );

          yield* store.snooze(
            id,
            "2026-12-06T09:00:00.000Z",
            "check the deploy",
          );
          assert.strictEqual(yield* note(), "check the deploy");

          // Reloading from SQLite keeps it.
          const reloaded = yield* makeSessionLabels;
          const fromDb = (yield* reloaded.current).find((l) => l.id === id);
          assert.strictEqual(fromDb?.snoozeNote, "check the deploy");

          yield* store.snooze(id, null);
          assert.strictEqual(yield* note(), "check the deploy");

          yield* store.snooze(id, "2026-12-07T09:00:00.000Z", "");
          assert.strictEqual(yield* note(), "");

          yield* store.snooze(id, "2026-12-07T09:00:00.000Z", "again");
          yield* store.setSnoozeNote(id, "");
          assert.strictEqual(yield* note(), "");

          yield* store.setSnoozeNote(id, "again");
          yield* store.archive(id, true);
          assert.strictEqual(yield* note(), "");
        }),
      ),
  );
});
