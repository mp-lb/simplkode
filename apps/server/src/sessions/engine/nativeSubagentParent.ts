import {
  isProviderNativeSubagentThread,
  type AppThread,
  type ThreadId,
} from "@mp-lb/simplcode-contracts";

/**
 * The parent of a harness's own subagent (a child thread its provider runs);
 * null for any other thread.
 */
export const nativeSubagentParent = (
  thread: Pick<AppThread, "lineage" | "creationSource">,
): ThreadId | null =>
  isProviderNativeSubagentThread(thread) ? thread.lineage.parentThreadId : null;
