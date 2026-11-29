import * as Effect from "effect/Effect";
import type * as ThreadLaunchService from "../../orchestration-v2/threads/ThreadLaunchService.ts";
import * as ThreadMessageIntake from "../../orchestration-v2/threads/ThreadMessageIntake.ts";
import * as ServerRuntimeStartup from "../../serverRuntimeStartup.ts";
import type { IntakeServices } from "./IntakeServices.ts";

/** Creates a thread and, with an initial message, starts its first run. */
export const launchThread = (input: ThreadLaunchService.ThreadLaunchInput) =>
  Effect.gen(function* () {
    const startup = yield* ServerRuntimeStartup.ServerRuntimeStartup;
    const intake = yield* Effect.context<IntakeServices>();
    yield* startup.enqueueCommand(
      ThreadMessageIntake.launchThread(input).pipe(Effect.provide(intake)),
    );
  });
