import * as Effect from "effect/Effect";
import { perPlatform } from "./perPlatform.ts";
import { startDetached } from "./startDetached.ts";

/** Opens an http(s) URL in the user's default browser. */
export const openUrl = (url: string) =>
  Effect.gen(function* () {
    const [executable, ...args] = yield* perPlatform("open a browser", {
      macos: ["open", url],
      linux: ["xdg-open", url],
      // `start`'s first quoted argument is the window title.
      windows: ["cmd.exe", "/c", "start", '""', url.replaceAll("&", "^&")],
    });

    yield* startDetached(executable!, args);
  });
