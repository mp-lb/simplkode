import { IntegrationFailed, type ProviderState } from "@mp-lb/simplkode-integration-core";
import * as Effect from "effect/Effect";

const EVERY = "5 seconds";
const GIVE_UP_AFTER = "10 minutes";

/**
 * Checks a provider every few seconds until `until` holds of it, such as
 * while the user signs in in a terminal. Gives up after ten minutes.
 */
export const waitForProvider = <E, R>(
  check: Effect.Effect<ProviderState, E, R>,
  until: (state: ProviderState) => boolean,
  what: string,
) => {
  const attempt: Effect.Effect<ProviderState, E, R> = Effect.flatMap(check, (state) =>
    until(state) ? Effect.succeed(state) : Effect.andThen(Effect.sleep(EVERY), attempt),
  );
  return attempt.pipe(
    Effect.timeoutOrElse({
      duration: GIVE_UP_AFTER,
      orElse: () =>
        Effect.fail(new IntegrationFailed({ message: `Stopped waiting for ${what}. Try again when you're ready.` })),
    }),
  );
};
