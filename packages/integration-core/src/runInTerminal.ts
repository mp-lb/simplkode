import { openTerminal } from "@mp-lb/simplcode-system";
import * as Effect from "effect/Effect";
import type { IntegrationContext } from "./IntegrationContext.ts";

/**
 * Gives the user a command to run themselves, such as an interactive
 * sign-in: in a new terminal window when one can be opened, otherwise as
 * text to copy. It doesn't wait for the command.
 */
export const runInTerminal = (
  context: Pick<IntegrationContext, "report">,
  command: string,
) =>
  openTerminal(command).pipe(
    Effect.as(true),
    Effect.catch((error) =>
      Effect.as(Effect.logInfo("Couldn't open a terminal", { error }), false),
    ),
    Effect.flatMap((opened) =>
      context.report({ _tag: "terminal", command, opened }),
    ),
  );
