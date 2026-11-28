import type { OrchestrationV2Command } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../orchestration-v2/ThreadManagementService.ts";
import * as ThreadMessageIntake from "../../orchestration-v2/ThreadMessageIntake.ts";
import { userFacingDispatchErrorMessage } from "../../orchestration-v2/UserFacingErrors.ts";
import * as ServerRuntimeStartup from "../../serverRuntimeStartup.ts";
import type { IntakeServices } from "./IntakeServices.ts";

/** Sends one command to the engine, failing with a message users can read. */
export const dispatchCommand = (command: OrchestrationV2Command) =>
  Effect.gen(function* () {
    const startup = yield* ServerRuntimeStartup.ServerRuntimeStartup;
    const intake = yield* Effect.context<IntakeServices>();
    yield* startup
      .enqueueCommand(
        ThreadMessageIntake.dispatchCommand(
          ThreadManagementService.withCreationProvenance(command, {
            createdBy: "user",
            creationSource: "web",
          }),
          { managesProviders: true },
        ).pipe(Effect.provide(intake)),
      )
      .pipe(
        Effect.mapError((cause) => ({
          message:
            userFacingDispatchErrorMessage(cause) ??
            ("message" in cause && typeof cause.message === "string"
              ? cause.message
              : "The engine rejected the command."),
        })),
      );
  });
