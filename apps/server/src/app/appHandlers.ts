import { AppRpcs } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { findT3Chats } from "../importers/t3/findT3Chats.ts";
import type { SessionLabelsStore } from "./makeSessionLabels.ts";

/** The app's calls, answered from its own stores. */
export const appHandlers = (deps: { readonly labels: SessionLabelsStore }) =>
  AppRpcs.of({
    labels: () => deps.labels.changes,
    snooze: ({ id, until }) => deps.labels.snooze(id, until),
    settle: ({ id, settled }) => deps.labels.settle(id, settled),
    // T3's database is another app's: if it can't be read, there's nothing to import.
    t3Chats: () =>
      Effect.try(findT3Chats).pipe(
        Effect.tapError((cause) =>
          Effect.logWarning("Could not read T3 Code's chats", { cause }),
        ),
        Effect.orElseSucceed(() => []),
      ),
  });
