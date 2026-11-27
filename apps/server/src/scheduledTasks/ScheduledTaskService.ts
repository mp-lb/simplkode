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
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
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

// Generated placeholders (`zap t t3port -- stub-cuts`): ported code uses these,
// but Simplcode doesn't support them; they throw when used.
/* eslint-disable */
import { unsupported as unsupportedExport, unsupportedLayer as emptyLayer, unsupportedLayerFactory as emptyLayerFactory } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
export type ScheduledTaskWebhookOrigin<_A = any, _B = any, _C = any, _D = any> = any;
export const ScheduledTaskWebhookOrigin: any = unsupportedExport("apps/server/src/scheduledTasks/ScheduledTaskService.ts", "ScheduledTaskWebhookOrigin");
export type relayHookBaseUrl<_A = any, _B = any, _C = any, _D = any> = any;
export const relayHookBaseUrl: any = unsupportedExport("apps/server/src/scheduledTasks/ScheduledTaskService.ts", "relayHookBaseUrl");
