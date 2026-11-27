// Stub for T3 Code's apps/server/src/scheduledTasks/ScheduledTaskService.ts.
// Simplcode doesn't port scheduled tasks, so a thread has none to delete.
// Grow this only as ported code needs more of the upstream interface.
import type { ProjectId, ThreadId } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class ScheduledTaskService extends Context.Service<
  ScheduledTaskService,
  {
    readonly deleteForThread: (threadId: ThreadId) => Effect.Effect<void>;
    readonly moveThreadTasks: (input: {
      readonly threadIds: ReadonlyArray<ThreadId>;
      readonly projectId: ProjectId;
    }) => Effect.Effect<void>;
  }
>()("t3/scheduledTasks/ScheduledTaskService") {}

export const layer = Layer.succeed(ScheduledTaskService, {
  deleteForThread: () => Effect.void,
  moveThreadTasks: () => Effect.void,
});
