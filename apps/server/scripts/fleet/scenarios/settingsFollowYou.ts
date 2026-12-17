// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { FleetScenario } from "../FleetScenario.ts";

export const settingsFollowYou: FleetScenario = {
  name: "settingsFollowYou",
  description:
    "Cloud settings survive a relay restart and computers that are never online together",
  run: ({ computer, computerLink, addComputer, check, relay }) =>
    Effect.gen(function* () {
      const app = yield* computer.appClient();
      yield* app.setPinnedTags({ tags: ["fleet-a"] });
      const initial = yield* app.settings().pipe(Stream.runHead);
      if (initial._tag === "None") return yield* Effect.die("Missing settings");
      yield* app.saveSettings({
        settings: {
          ...initial.value,
          organizerInstructions: "Short labels",
          reposFolder: "/first-machine",
          integrations: { git: false, zapper: true },
        },
      });
      const repo = yield* app.createRepo({
        content: {
          slug: "cloud",
          type: "github",
          remote: "ada/cloud",
          localPath: "/first-machine/cloud",
          description: "test",
          tags: ["work"],
          emoji: "",
          setupCommand: "private",
        },
      });
      yield* check(
        "first computer uploads alone",
        (yield* app.syncSettingsNow()) === null &&
          !!(yield* computer.fleet)?.lastSettingsSync,
      );
      const stamp = (yield* computer.fleet)?.lastSettingsSync;
      computerLink.offline();
      yield* app.setPinnedTags({ tags: ["local"] });
      yield* check(
        "offline sync leaves timestamp alone",
        !!(yield* app.syncSettingsNow()) &&
          (yield* computer.fleet)?.lastSettingsSync === stamp,
      );
      yield* Effect.promise(() => relay.restart());
      const other = yield* addComputer;
      const second = yield* other.appClient();
      yield* check(
        "new computer opts in",
        !(yield* other.fleet)?.lastSettingsSync &&
          (yield* second.syncSettingsNow()) === null,
      );
      const tags = yield* second.pinnedTags().pipe(Stream.runHead);
      const settings = yield* second.settings().pipe(Stream.runHead);
      const exported = yield* second.exportRepos();
      yield* check(
        "gets the uploaded tags",
        tags._tag === "Some" && tags.value.join() === "fleet-a",
      );
      yield* check(
        "preferences transfer and folders stay local",
        settings._tag === "Some" &&
          settings.value.organizerInstructions === "Short labels" &&
          settings.value.integrations.zapper &&
          settings.value.reposFolder !== "/first-machine",
      );
      const restored = exported.repos[0];
      yield* check(
        "repo metadata only",
        restored?.remote === "ada/cloud" &&
          restored.setupCommand === "" &&
          restored.localPath !== repo.localPath,
      );
      computerLink.online();
      yield* app.deleteRepo({ id: repo.id });
      yield* app.syncSettingsNow();
      yield* second.syncSettingsNow();
      yield* check(
        "repo deletion survives stale client",
        (yield* second.exportRepos()).repos.length === 0,
      );
      yield* second.stopSettingsSync();
      yield* check(
        "automatic sync disabled",
        !(yield* other.fleet)?.lastSettingsSync,
      );
    }),
};
