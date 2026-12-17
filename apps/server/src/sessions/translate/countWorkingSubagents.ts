import {
  isListedThreadLineage,
  isProviderNativeSubagentThread,
  type ThreadId,
  type ThreadShellSnapshot,
} from "@mp-lb/simplkode-contracts";
import { busyStatuses } from "./busyStatuses.ts";
import { waitsOnUser } from "./waitsOnUser.ts";

/** Delegates have runs. Native agents report progress through their parent's turn items. */
export function countWorkingSubagents(snapshot: ThreadShellSnapshot) {
  const threads = new Map(snapshot.threads.map((thread) => [thread.id, thread]));
  const counts = new Map<ThreadId, number>();
  const add = (root: ThreadId) => counts.set(root, (counts.get(root) ?? 0) + 1);
  for (const thread of snapshot.threads) {
    if (
      !isListedThreadLineage(thread.lineage) &&
      !isProviderNativeSubagentThread(thread) &&
      busyStatuses.has(thread.status) &&
      !waitsOnUser(thread.pendingRuntimeRequest)
    ) {
      add(thread.lineage.rootThreadId);
    }
  }

  const seen = new Set<ThreadId>();
  for (const { parentThreadId, childThreadId } of snapshot.activeNativeSubagents ?? []) {
    const parent = threads.get(parentThreadId);
    if (!parent) continue;
    if (childThreadId !== null) {
      const child = threads.get(childThreadId);
      if (seen.has(childThreadId) || (child && waitsOnUser(child.pendingRuntimeRequest))) continue;
      seen.add(childThreadId);
    }
    add(parent.lineage.rootThreadId);
  }
  return counts;
}
