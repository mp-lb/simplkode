// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";
import type { Computer } from "../startComputer.ts";

/** Waits up to 20 s for `computer`'s pinned tags to be `tags`; its last ones. */
const pinnedOn = (computer: Computer, tags: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const started = Date.now();
    for (;;) {
      const now = yield* Effect.gen(function* () {
        const app = yield* computer.appClient();
        const found = yield* app.pinnedTags().pipe(Stream.runHead);
        return found._tag === "Some" ? found.value : [];
      }).pipe(
        Effect.scoped,
        Effect.orElseSucceed((): ReadonlyArray<string> => []),
      );
      if (now.join() === tags.join() || Date.now() - started > 20_000)
        return now;
      yield* Effect.sleep("250 millis");
    }
  });

const pin = (computer: Computer, tags: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const app = yield* computer.appClient();
    yield* app.setPinnedTags({ tags: [...tags] });
  }).pipe(Effect.scoped, Effect.orDie);

export const settingsFollowYou: FleetScenario = {
  name: "settingsFollowYou",
  description:
    "Pinned tags changed on one computer reach the others, including one that was offline, and the newest change wins",
  run: ({ computer, computerLink, addComputer, check }) =>
    Effect.gen(function* () {
      const app = yield* computer.appClient();
      const alone = yield* app.syncSettingsNow();
      yield* check(
        "no false success while alone",
        alone.online === 0 &&
          alone.synced === 0 &&
          !(yield* computer.fleet)?.lastSettingsSync,
      );
      const other = yield* addComputer;
      const both = () =>
        Effect.gen(function* () {
          const started = Date.now();
          while (Date.now() - started < 20_000) {
            const state = yield* computer.fleet;
            if (
              state?.computers.some(
                (one) => one.id === other.id && one.state.status === "online",
              )
            )
              return true;
            yield* Effect.sleep("250 millis");
          }
          return false;
        });
      yield* check("the computers reach each other", yield* both());

      const otherApp = yield* other.appClient();
      const initial = yield* otherApp.settings().pipe(Stream.runHead);
      if (initial._tag === "None") return yield* Effect.die("Missing settings");
      yield* otherApp.saveSettings({
        settings: {
          ...initial.value,
          organizerInstructions: "Keep labels short",
          reposFolder: "/other-machine",
        },
      });
      yield* pin(computer, ["fleet-a"]);
      const result = yield* app.syncSettingsNow();
      yield* check(
        "manual sync reaches the online computer",
        result.synced === 1 && !!(yield* computer.fleet)?.lastSettingsSync,
        result,
      );
      const pulled = yield* app.settings().pipe(Stream.runHead);
      yield* check(
        "the same sync pulls instructions and keeps paths local",
        pulled._tag === "Some" &&
          pulled.value.organizerInstructions === "Keep labels short" &&
          pulled.value.reposFolder !== "/other-machine",
      );
      const first = yield* pinnedOn(other, ["fleet-a"]);
      yield* check(
        "a change reaches the other computer",
        first.join() === "fleet-a",
        first,
      );

      computerLink.offline();
      yield* Effect.sleep("1 second");
      yield* pin(other, ["fleet-b", "fleet-a"]);
      computerLink.online();
      const back = yield* pinnedOn(computer, ["fleet-b", "fleet-a"]);
      yield* check(
        "a computer that was offline gets it when it's back",
        back.join() === "fleet-b,fleet-a",
        back,
      );
      const kept = yield* pinnedOn(other, ["fleet-b", "fleet-a"]);
      yield* check(
        "the newer change isn't undone by the older one",
        kept.join() === "fleet-b,fleet-a",
        kept,
      );
    }),
};
