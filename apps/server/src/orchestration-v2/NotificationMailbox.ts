import type { OrchestrationV2ConversationMessage } from "@mp-lb/simplcode-contracts";

export function isBufferedProviderNotification(
  message: Pick<
    OrchestrationV2ConversationMessage,
    "createdBy" | "creationSource" | "notification"
  >,
): boolean {
  return (
    message.createdBy === "agent" &&
    message.creationSource === "provider" &&
    message.notification !== undefined
  );
}
