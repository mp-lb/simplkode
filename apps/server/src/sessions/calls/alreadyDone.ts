import { SessionError } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { commandIdFor } from "../commandIdFor.ts";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";

/**
 * Whether the engine already carried out the client's command `clientId`
 * (false without one). A command it refused fails again the same way, so a
 * repeat always gets the first try's outcome. For calls that do work before
 * reaching the engine (such as taking uploads), which a repeat must skip.
 */
export const alreadyDone = (
  deps: SessionsDeps,
  clientId: string | undefined,
) =>
  clientId === undefined
    ? Effect.succeed(false)
    : deps.engine.receipt(commandIdFor(clientId)).pipe(
        Effect.mapError(rejected),
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.succeed(false),
            onSome: (receipt) =>
              receipt.status === "accepted"
                ? Effect.succeed(true)
                : Effect.fail(
                    new SessionError({
                      reason: "rejected",
                      message: receipt.error ?? "The computer refused it.",
                    }),
                  ),
          }),
        ),
      );
