import * as Effect from "effect/Effect";
import { perPlatform } from "./perPlatform.ts";
import { startDetached } from "./startDetached.ts";

/** Opens a folder in the system's file manager, without waiting for it. */
export const openFolder = (path: string) =>
  Effect.gen(function* () {
    const executable = yield* perPlatform("open a folder", {
      macos: "open",
      linux: "xdg-open",
      windows: "explorer",
    });

    yield* startDetached(executable, [path]);
  });
