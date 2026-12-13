import type { PendingBackgroundTask } from "@mp-lb/simplkode-contracts";
import type { Session } from "@mp-lb/simplkode-sessions";
import { backgroundWorkHoldsCompletion } from "@mp-lb/simplkode-shared/enginePendingBackgroundWork";
import { toSessionStatus } from "./toSessionStatus.ts";

/** Both the sidebar and the open chat use the same settled task roster. */
export function toSessionActivity(
  runStatus: string,
  waitsOnUser: boolean,
  tasks: readonly PendingBackgroundTask[],
): Pick<Session, "status" | "waitReasons"> {
  const status = toSessionStatus(runStatus, waitsOnUser, backgroundWorkHoldsCompletion(tasks));
  if (status !== "background") return { status };

  const waits = tasks.filter((task) => task.awaited === true || task.kind === "background_task");
  const needsUser = waits.some((task) => task.needsUserAction);
  const waitReasons = waits.flatMap((task) =>
    task.description && (!needsUser || task.needsUserAction) ? [task.description] : [],
  );
  return {
    status: needsUser ? "waiting" : status,
    ...(waitReasons.length ? { waitReasons } : {}),
  };
}
