/** One message of a conversation as sent to a model API. */
export type ChatTurn = {
  readonly role: "user" | "assistant";
  readonly text: string;
};
