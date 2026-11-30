import { AppRpcs } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { findT3Chats } from "../importers/t3/findT3Chats.ts";
import type { SessionImportsStore } from "./makeSessionImports.ts";
import type { SessionLabelsStore } from "./makeSessionLabels.ts";

/** The app's calls, answered from its own stores. */
export const appHandlers = (deps: {
  readonly labels: SessionLabelsStore;
  readonly imports: SessionImportsStore;
}) =>
  AppRpcs.of({
    labels: () => deps.labels.changes,
    snooze: ({ id, until }) => deps.labels.snooze(id, until),
    archive: ({ id, archived }) => deps.labels.archive(id, archived),
    pin: ({ id, pinned }) => deps.labels.pin(id, pinned),
    recordImport: ({ id, source }) =>
      Effect.gen(function* () {
        const earlier = yield* deps.imports.record(id, source);
        yield* Effect.forEach(
          earlier,
          (old) => deps.labels.archive(old, true),
          {
            discard: true,
          },
        );
      }),
    // T3's database is another app's: if it can't be read, there's nothing to import.
    t3Chats: () =>
      Effect.gen(function* () {
        const imported = yield* deps.imports.sources;
        const chats = yield* Effect.try(findT3Chats).pipe(
          Effect.tapError((cause) =>
            Effect.logWarning("Could not read T3 Code's chats", { cause }),
          ),
          Effect.orElseSucceed(() => []),
        );
        return chats.map((chat) => ({
          ...chat,
          imported: imported.has(chat.source),
        }));
      }),
  });
