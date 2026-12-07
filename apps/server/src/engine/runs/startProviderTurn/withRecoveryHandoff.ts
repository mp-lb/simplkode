import type { ContextHandoff, RunId } from "@mp-lb/simplkode-contracts";

/** Places a recovery summary among a run's pending handoffs. */
export const withRecoveryHandoff = (
  effectiveHandoffs: ReadonlyArray<ContextHandoff>,
  runId: RunId,
  handoff: ContextHandoff,
) => {
  // Delivery ranks later handoffs as newer history. Pending handoffs from
  // earlier runs predate this summary; handoffs for this run (provider-switch
  // delta) are newer and must stay last.
  return [
    ...effectiveHandoffs.filter((candidate) => candidate.targetRunId !== runId),
    handoff,
    ...effectiveHandoffs.filter((candidate) => candidate.targetRunId === runId),
  ];
};
