import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../orchestration-v2/ThreadManagementService.ts";

/** Every thread that isn't archived or deleted. */
export const activeThreads = Effect.gen(function* () {
  const threads = yield* ThreadManagementService.ThreadManagementService;
  const snapshot = yield* threads.getShellSnapshot({ location: "active" });
  return snapshot.threads;
});
