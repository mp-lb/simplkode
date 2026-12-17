import { isListedThreadLineage } from "@mp-lb/simplkode-contracts";
import { countWorkingSubagents } from "../translate/countWorkingSubagents.ts";
import * as Effect from "effect/Effect";
import * as ThreadManagementService from "../../engine/threads/ThreadManagementService.ts";

/** Keep children out of the list, but report their activity on the root. */
export const activeThreads = Effect.gen(function* () {
  const threads = yield* ThreadManagementService.ThreadManagementService;
  const snapshot = yield* threads.getShellSnapshot({ location: "active" });
  const counts = countWorkingSubagents(snapshot);
  return snapshot.threads
    .filter((thread) => isListedThreadLineage(thread.lineage))
    .map((thread) => ({ thread, workingSubagents: counts.get(thread.id) ?? 0 }));
});
