/**
 * What a provider reports while a session runs, normalized across providers.
 * Message and tool call ids are stable within a session, so consumers can
 * update earlier items in place.
 */
export type AgentEvent =
  /** The provider's own id for the conversation, used to resume it later. */
  | { type: "session_started"; providerSessionId: string }
  /** Streamed text for an assistant message that is still being written. */
  | { type: "text_delta"; messageId: string; text: string }
  /** The full text of an assistant message once it is complete. */
  | { type: "message_completed"; messageId: string; text: string }
  | { type: "tool_started"; toolCallId: string; name: string; input: unknown }
  | {
      type: "tool_completed";
      toolCallId: string;
      output: string;
      isError: boolean;
    }
  /** The agent finished responding to the latest user message. */
  | { type: "turn_completed" }
  | { type: "turn_failed"; message: string }
  /** The provider session stopped and can no longer take messages. */
  | { type: "session_ended" };
