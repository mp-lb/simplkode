import type { ProviderTurn } from "@mp-lb/simplkode-contracts";

export function isTerminalProviderTurnStatus(status: ProviderTurn["status"]): boolean {
  return (
    status === "completed" ||
    status === "interrupted" ||
    status === "failed" ||
    status === "cancelled"
  );
}
