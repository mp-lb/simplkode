/** One message of a quick chat as sent to a provider. */
export type QuickChatTurn = {
  readonly role: "user" | "assistant";
  readonly text: string;
};
