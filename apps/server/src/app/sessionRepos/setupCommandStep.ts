import type { SetupEvent, SetupStep } from "@mp-lb/simplcode-app";
import * as Stream from "effect/Stream";
import { runShellCommand } from "../../commands/runShellCommand.ts";
import { batchOutput } from "./batchOutput.ts";
import { StepFailed } from "./StepFailed.ts";

/** Runs `step`'s command in `cwd`, passing its output on; fails unless it exits with 0. */
export const setupCommandStep = (step: SetupStep & { readonly command: string }, cwd: string) =>
  Stream.concat(
    Stream.succeed<SetupEvent>({ _tag: "started", step: step.id }),
    batchOutput(runShellCommand(step.command, cwd)).pipe(
      Stream.flatMap((event): Stream.Stream<SetupEvent, StepFailed> => {
        switch (event._tag) {
          case "output":
            return Stream.succeed({ _tag: "output", step: step.id, text: event.text });
          case "exited":
            return event.code === 0
              ? Stream.succeed({ _tag: "done", step: step.id })
              : Stream.fail(
                  new StepFailed({
                    step: step.id,
                    message: `The setup command exited with code ${event.code}.`,
                  }),
                );
          case "failed":
            return Stream.fail(new StepFailed({ step: step.id, message: event.message }));
        }
      }),
    ),
  );
