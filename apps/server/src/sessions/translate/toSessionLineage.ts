import { SessionId } from "@mp-lb/simplcode-sessions";
import {
  isProviderNativeSubagentThread,
  type OrchestrationV2AppThread,
} from "@mp-lb/simplcode-contracts";

/**
 * A session's parent and whether it takes messages. A subagent session is a
 * child thread: a harness's own subagent only its provider drives, or a task
 * an agent delegated, which the user can message like any session.
 */
export const toSessionLineage = (
  thread: Pick<OrchestrationV2AppThread, "lineage" | "creationSource">,
) => ({
  parentId:
    thread.lineage.relationshipToParent === "subagent" &&
    thread.lineage.parentThreadId !== null
      ? SessionId.make(thread.lineage.parentThreadId)
      : null,
  takesMessages: !isProviderNativeSubagentThread(thread),
});
