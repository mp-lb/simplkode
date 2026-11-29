import type {
  Run,
  ThreadProjection,
} from "@mp-lb/simplcode-contracts";

export type ThreadManagementTerminalRunStatus = Extract<
  Run["status"],
  "completed" | "failed" | "cancelled" | "interrupted" | "rolled_back"
>;

export const ACTIVE_RUN_STATUSES = [
  "starting",
  "running",
  "waiting",
] as const satisfies ReadonlyArray<Run["status"]>;

export function isActiveRun(run: Run): boolean {
  return (ACTIVE_RUN_STATUSES as ReadonlyArray<Run["status"]>).includes(run.status);
}

export function isTerminalRunStatus(
  status: Run["status"],
): status is ThreadManagementTerminalRunStatus {
  return (
    status === "completed" ||
    status === "failed" ||
    status === "cancelled" ||
    status === "interrupted" ||
    status === "rolled_back"
  );
}

export function latestRun(
  projection: Pick<ThreadProjection, "runs">,
): Run | undefined {
  return projection.runs.toSorted((left, right) => right.ordinal - left.ordinal)[0];
}

export function latestRestartContinuation(
  runs: ReadonlyArray<Run>,
  run: Run,
): Run {
  let current = run;
  for (let hops = 0; hops < runs.length; hops++) {
    const next = runs.find((candidate) => candidate.restartContinuationOfRunId === current.id);
    if (next === undefined) break;
    current = next;
  }
  return current;
}

export function latestActiveRun(
  projection: Pick<ThreadProjection, "runs">,
): Run | undefined {
  return projection.runs
    .filter(isActiveRun)
    .toSorted((left, right) => right.ordinal - left.ordinal)[0];
}

export function latestSteerableRun(
  projection: Pick<ThreadProjection, "runs" | "providerTurns">,
): Run | undefined {
  return projection.runs
    .filter(
      (run) =>
        run.status === "running" &&
        run.activeAttemptId !== null &&
        projection.providerTurns.some(
          (turn) => turn.runAttemptId === run.activeAttemptId && turn.status === "running",
        ),
    )
    .toSorted((left, right) => right.ordinal - left.ordinal)[0];
}
