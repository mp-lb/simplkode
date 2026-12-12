import type { FeedState } from "@mp-lb/simplkode-sessions"

/** A feed state for tests: an empty thread `t1`, plus the parts given. */
export function makeFeedState(parts: Partial<FeedState> = {}): FeedState {
  return {
    thread: {
      id: "t1",
      providerInstanceId: "claude",
      activeProviderThreadId: null,
      lineage: { relationshipToParent: null },
      createdBy: "user",
      creationSource: "user",
    } as unknown as FeedState["thread"],
    visibleTurnItems: [],
    runs: [],
    attempts: [],
    nodes: [],
    plans: [],
    providerSessions: [],
    providerThreads: [],
    providerTurns: [],
    checkpoints: [],
    hasMoreHistory: false,
    attachmentUrls: {},
    ...parts,
  }
}
