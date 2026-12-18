import type { Access, ModelChoice, SessionId } from "@mp-lb/simplkode-sessions";
import { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { commandIdFor } from "../commandIdFor.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { accessToRuntimeMode } from "../translate/accessToRuntimeMode.ts";
import { toModelSelection } from "../translate/toModelSelection.ts";
import { dispatch } from "./dispatch.ts";
import { refuseNativeSubagent } from "./refuseNativeSubagent.ts";

/** Changes a session's model or access level from its next turn, or renames it. */
export const updateSession = (
  deps: SessionsDeps,
  input: {
    readonly commandId?: string | undefined;
    readonly id: SessionId;
    readonly model?: ModelChoice | undefined;
    readonly access?: Access | undefined;
    readonly title?: string | undefined;
  },
) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(input.id);
    if (input.model !== undefined || input.access !== undefined)
      yield* refuseNativeSubagent(deps, input.id, "change its model or access");
    if (input.title !== undefined)
      yield* dispatch(deps, {
        type: "thread.metadata.update",
        commandId: commandIdFor(input.commandId, "title"),
        threadId,
        title: input.title,
      });
    if (input.model !== undefined)
      yield* dispatch(deps, {
        type: "thread.model-selection.set",
        commandId: commandIdFor(input.commandId, "model"),
        threadId,
        modelSelection: yield* toModelSelection(
          deps.engine.providers,
          input.model,
        ),
      });
    if (input.access !== undefined)
      yield* dispatch(deps, {
        type: "thread.runtime-mode.set",
        commandId: commandIdFor(input.commandId, "access"),
        threadId,
        runtimeMode: accessToRuntimeMode(input.access),
      });
  });
