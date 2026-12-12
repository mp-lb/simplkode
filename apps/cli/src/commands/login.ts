import * as Effect from "effect/Effect";
import { callApp } from "../callApp.ts";
import { canOpenBrowser } from "../canOpenBrowser.ts";
import type { ServerAddress } from "../findServer.ts";
import { formatFleet } from "../formatFleet.ts";
import { readFleet } from "../readFleet.ts";
import { signInFleet } from "../signInFleet.ts";

/**
 * `simplkode login`: signs the running computer in to a MAP Lab account,
 * which joins it to the fleet.
 */
export const login = async (server: ServerAddress) => {
  const state = await callApp(
    server,
    (app) =>
      Effect.gen(function* () {
        const now = yield* readFleet(app);
        if (now.account.user) return now;
        yield* signInFleet(app, canOpenBrowser());
        // Give the relay a moment, so the fleet shows.
        yield* Effect.sleep("2 seconds");
        return yield* readFleet(app);
      }),
    { patient: true },
  );

  process.stdout.write(formatFleet(state));
};
