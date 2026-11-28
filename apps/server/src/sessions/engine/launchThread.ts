import * as Effect from "effect/Effect";
import * as ThreadLaunchService from "../../orchestration-v2/ThreadLaunchService.ts";
import * as ThreadMessageIntake from "../../orchestration-v2/ThreadMessageIntake.ts";
import * as ServerRuntimeStartup from "../../serverRuntimeStartup.ts";
import type { IntakeServices } from "./IntakeServices.ts";

/** Creates a thread and, with an initial message, starts its first run. */
export const launchThread = (input: ThreadLaunchService.ThreadLaunchInput) =>
  Effect.gen(function* () {
    const startup = yield* ServerRuntimeStartup.ServerRuntimeStartup;
    const threadLaunch = yield* ThreadLaunchService.ThreadLaunchService;
    const intake = yield* Effect.context<IntakeServices>();
    yield* startup.enqueueCommand(
      threadLaunch
        .checkWorktreeBase({
          commandId: input.commandId,
          projectId: input.projectId,
          workspaceStrategy: input.workspaceStrategy,
        })
        .pipe(
          Effect.andThen(ThreadMessageIntake.launchThread(input)),
          Effect.provide(intake),
        ),
    );
  });
