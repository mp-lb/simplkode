import type {
  Run,
  ThreadProjection,
} from "@mp-lb/simplkode-contracts";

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

export function latestActiveRun(
  projection: Pick<ThreadProjection, "runs">,
): Run | undefined {
  return projection.runs
    .filter(isActiveRun)
    .toSorted((left, right) => right.ordinal - left.ordinal)[0];
}

