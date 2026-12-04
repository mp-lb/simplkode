import * as Effect from "effect/Effect";
import type { IntegrationContext } from "./IntegrationContext.ts";
import { runInTerminal } from "./runInTerminal.ts";

/**
 * Signs in with a CLI's own interactive sign-in: runs `command` in a terminal
 * for the user, then waits until the engine sees the provider signed in.
 */
export const signInInTerminal = (
  context: IntegrationContext,
  command: string,
  name: string,
) =>
  Effect.gen(function* () {
    yield* runInTerminal(context, command);
    yield* context.report({
      _tag: "progress",
      text: `Waiting for you to sign in to ${name} in the terminal…`,
    });

    yield* context.provider.waitFor(
      (state) => state.signedIn === true,
      `you to sign in to ${name}`,
    );

    return `Signed in to ${name}.`;
  });
