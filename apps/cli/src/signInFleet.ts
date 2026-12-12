import type { AppClient, FleetState } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { askLine } from "./askLine.ts";
import { CliError } from "./CliError.ts";

/**
 * Signs the server in to a MAP Lab account, which joins the fleet. It
 * prints the sign-in page (and opens it here when `openBrowser`); when the
 * browser is on another machine, the page it comes back to fails to load,
 * and the person pastes its address here. Ends signed in, or fails.
 */
export const signInFleet = (app: AppClient, openBrowser: boolean) =>
  Effect.gen(function* () {
    yield* Effect.forkScoped(app.signIn({ openBrowser }));

    const firstOf = (ready: (state: FleetState) => boolean) =>
      app.fleet().pipe(Stream.filter(ready), Stream.runHead);

    const started = yield* firstOf(
      (state) =>
        state.account.user !== null || state.account.signInUrl !== null,
    );

    if (started._tag === "None")
      return yield* Effect.fail(new CliError("Sign-in ended."));
    if (started.value.account.user) return started.value;

    process.stderr.write(
      `\nSign in to MAP Lab in a browser:\n\n  ${started.value.account.signInUrl}\n\n` +
        "If the browser is on another machine, the page it lands on after you sign in won't load.\n" +
        "Copy that page's address and paste it here.\n\n",
    );

    const pasted = Effect.gen(function* () {
      for (;;) {
        const address = yield* Effect.promise((signal) =>
          askLine("Address: ", signal),
        );

        if (address.trim() === "") continue;
        if (yield* app.finishSignIn({ address })) return yield* Effect.never;
        process.stderr.write(
          "That isn't the address the sign-in page landed on. Try again.\n",
        );
      }
    });

    const finished = firstOf(
      (state) =>
        state.account.user !== null ||
        (!state.account.signingIn && state.account.error !== null),
    );

    const ended = yield* Effect.raceFirst(finished, pasted);
    if (ended._tag === "None")
      return yield* Effect.fail(new CliError("Sign-in ended."));
    if (!ended.value.account.user)
      return yield* Effect.fail(
        new CliError(
          `Sign-in failed: ${ended.value.account.error ?? "it didn't finish"}`,
        ),
      );
    return ended.value;
  });
