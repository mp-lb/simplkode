// Modified from T3 Code: delegation, background_wait and request_secret. Every credential belongs to a thread, so
// T3's access wrappers (outside clients, links, read-only callers) have nothing to check.
import * as Effect from "effect/Effect";

import * as McpInvocationContext from "../../McpInvocationContext.ts";
import * as OrchestratorMcpService from "../../OrchestratorMcpService.ts";
import { OrchestratorToolkit } from "./tools.ts";

export const layer = OrchestratorToolkit.toLayer(
  Effect.gen(function* () {
    const service = yield* OrchestratorMcpService.OrchestratorMcpService;
    return {
      delegate_task: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* service.delegateTask(scope, input);
        }),
      task_status: ({ taskId }) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* service.taskStatus(scope, taskId);
        }),
      task_cancel: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* service.cancelTask(scope, input);
        }),
      background_wait: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* service.backgroundWait(scope, input);
        }),
      request_secret: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* service.requestSecret(scope, input);
        }),
    };
  }),
);
