import { runShellCommand } from "@mp-lb/simplcode-system";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { IntegrationContext } from "./IntegrationContext.ts";
import { IntegrationFailed } from "./IntegrationFailed.ts";

/**
 * Runs shell text (such as an installer's `curl … | bash`) in the user's home
 * folder, showing its output as it comes. A non-zero exit fails, saying
 * `what` didn't work.
 */
export const runScript = (
  context: IntegrationContext,
  script: string,
  what: string,
) =>
  Effect.gen(function* () {
    yield* context.report({ _tag: "output", text: `$ ${script}\n` });
    let ending: string | null = `${what} didn't finish.`;
    yield* runShellCommand(
      script,
      process.env.HOME ?? process.env.USERPROFILE ?? process.cwd(),
    ).pipe(
      Stream.runForEach((event) => {
        switch (event._tag) {
          case "output":
            return context.report({ _tag: "output", text: event.text });
          case "exited":
            ending =
              event.code === 0
                ? null
                : `${what} failed (exit code ${event.code}).`;

            return Effect.void;
          case "failed":
            ending = `${what} failed: ${event.message}`;
            return Effect.void;
        }
      }),
    );

    if (ending !== null)
      return yield* new IntegrationFailed({ message: ending });
  });
