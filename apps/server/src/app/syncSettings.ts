import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import type { Fleet } from "../fleet/Fleet.ts";
import type { AppStoresShape } from "./AppStores.ts";

/** Only a successful manual sync enables the minute loop on this computer.
 * It also pulls while idle so edits made on an offline laptop reach us. */
export const syncSettings = ({
  fleet,
  synced,
  repos,
  settings,
  labels,
}: Pick<AppStoresShape, "synced" | "repos" | "settings" | "labels"> & {
  readonly fleet: Fleet["Service"];
}) =>
  Effect.gen(function* () {
    const lock = yield* Semaphore.make(1);
    const sync = (manual: boolean) =>
      lock.withPermits(1)(
        Effect.gen(function* () {
          const session = yield* fleet.cloudSession;
          if (!session) return "Sign in to sync settings.";
          if (!manual && !session.enabled) return null;
          const response = yield* session
            .exchange({
              preferences: yield* synced.snapshot,
              repos: yield* repos.cloud.snapshot(session.account),
            })
            .pipe(Effect.timeout("20 seconds"), Effect.result);
          if (!session.active()) return "Sync stopped.";
          if (response._tag === "Failure")
            return "Couldn’t reach settings sync. Your changes are saved locally. Try again.";
          yield* synced.merge(response.success.preferences);
          const skipped = yield* repos.cloud.merge(
            session.account,
            response.success.repos,
            (yield* settings.get).reposFolder,
            labels.forgetRepo,
          );
          yield* session.complete;
          return skipped
            ? "Some repos share a name with a local folder and were skipped."
            : null;
        }),
      );
    yield* Effect.gen(function* () {
      yield* Effect.sleep("1 minute");
      yield* sync(false);
    }).pipe(Effect.forever, Effect.forkScoped);
    return sync(true);
  });
