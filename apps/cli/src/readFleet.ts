import type { AppClient } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { CliError } from "./CliError.ts";

/** The server's place in the fleet, now. */
export const readFleet = (app: AppClient) =>
  app.fleet().pipe(
    Stream.runHead,
    Effect.flatMap((state) =>
      state._tag === "Some"
        ? Effect.succeed(state.value)
        : Effect.fail(new CliError("simplkode didn't say where it stands.")),
    ),
  );
