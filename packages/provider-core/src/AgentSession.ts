/** A live conversation with an agent, owned by one provider. */
export type AgentSession = {
  /** Sends a user message. Messages sent mid-turn queue behind the current turn. */
  send: (text: string) => void;
  /** Stops the current turn. The session stays open for further messages. */
  interrupt: () => Promise<void>;
  /** Ends the session and releases its process. */
  close: () => void;
};
