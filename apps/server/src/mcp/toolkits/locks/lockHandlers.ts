import * as Effect from "effect/Effect";
import * as LocksService from "../../../app/locks/LocksService.ts";
import * as ThreadManagementService from "../../../engine/threads/ThreadManagementService.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { makeChatNames } from "../session/makeChatNames.ts";
import { LockToolkit } from "./LockToolkit.ts";
import { runLockAction } from "./runLockAction.ts";

export const lockHandlers = LockToolkit.toLayer(
  Effect.gen(function* () {
    const locks = yield* LocksService.LocksService;
    const threads = yield* ThreadManagementService.ThreadManagementService;
    const deps = { locks, names: makeChatNames(threads) };
    return {
      lock: (input) =>
        Effect.gen(function* () {
          const scope = yield* McpInvocationContext.McpInvocationContext;
          return yield* runLockAction(deps, scope, input);
        }),
    };
  }),
);
