import {
  ORCHESTRATION_V2_WORKSPACE_PREPARATION_FAILURE_CODE,
  type OrchestrationV2TurnItem,
} from "@mp-lb/simplcode-contracts";

/**
 * The engine reports preparing a session's folder as a command. Users never
 * see the folder, so the step is hidden unless it failed.
 */
export const isHiddenEngineStep = (item: OrchestrationV2TurnItem): boolean =>
  (item.type === "command_execution" &&
    item.input === "Preparing workspace" &&
    item.status !== "failed") ||
  (item.type === "error" &&
    item.status === "cancelled" &&
    item.failure.code === ORCHESTRATION_V2_WORKSPACE_PREPARATION_FAILURE_CODE);
