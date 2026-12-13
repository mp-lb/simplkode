import {
  CommandId,
  OrchestratorMcpFailure,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import type * as ThreadManagementService from "../../../engine/threads/ThreadManagementService.ts";
import type { ChatNames } from "./ChatNames.ts";

const failed = (message: string) => (error: unknown) =>
  new OrchestratorMcpFailure({
    code: "orchestration_error",
    message: `${message}: ${error instanceof Error ? error.message : String(error)}`,
  });

/** Chat names from the engine's threads. */
export const makeChatNames = (
  threads: Pick<
    ThreadManagementService.ThreadManagementServiceShape,
    "getThreadShell" | "dispatch"
  >,
): ChatNames => ({
  get: (id) =>
    threads.getThreadShell(ThreadId.make(id)).pipe(
      Effect.map((shell) => shell?.title ?? ""),
      Effect.mapError(failed("Unable to read the chat's name")),
    ),
  set: (id, name) =>
    threads
      .dispatch({
        type: "thread.metadata.update",
        commandId: CommandId.make(`command:mcp-rename:${crypto.randomUUID()}`),
        threadId: ThreadId.make(id),
        title: name,
      })
      .pipe(
        Effect.asVoid,
        Effect.mapError(failed("Unable to rename the chat")),
      ),
});
