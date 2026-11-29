import { isListedThreadLineage } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../orchestration-v2/threads/ThreadManagementService.ts";

/**
 * Every thread that isn't archived or deleted, leaving out a harness's own
 * subagents: they belong to their session and show in its transcript.
 */
export const activeThreads = Effect.gen(function* () {
  const threads = yield* ThreadManagementService.ThreadManagementService;
  const snapshot = yield* threads.getShellSnapshot({ location: "active" });
  return snapshot.threads.filter((thread) =>
    isListedThreadLineage(thread.lineage),
  );
});
