import { query as sdkQuery } from "@anthropic-ai/claude-agent-sdk";
import type {
  AgentEvent,
  AgentSession,
  AgentSessionOptions,
} from "@mp-lb/simplcode-interim-provider-core";
import type { ClaudeProviderOptions } from "./ClaudeProviderOptions";
import { createClaudeMappingState } from "./ClaudeMappingState";
import { createMessageQueue } from "./createMessageQueue";
import { createUserMessage } from "./createUserMessage";
import { mapClaudeMessage } from "./mapClaudeMessage";

/**
 * Runs one long-lived Claude Code process for a session. Messages stream in
 * through a queue, so follow-ups reach the same process and context.
 */
export const startClaudeSession = (
  { cwd, resume, onEvent }: AgentSessionOptions,
  { executablePath, query = sdkQuery }: ClaudeProviderOptions = {},
): AgentSession => {
  const queue = createMessageQueue<ReturnType<typeof createUserMessage>>();
  const state = createClaudeMappingState();
  let closed = false;
  // A turn stopped on request ends with an error result; it isn't a failure.
  let interrupting = false;

  const conversation = query({
    prompt: queue.iterable,
    options: {
      cwd,
      ...(resume ? { resume } : {}),
      ...(executablePath ? { pathToClaudeCodeExecutable: executablePath } : {}),
      includePartialMessages: true,
      settingSources: ["user", "project", "local"],
      systemPrompt: { type: "preset", preset: "claude_code" },
      // Full access, matching T3 Code's default. There is no approval UI
      // yet, so nothing may wait on a person: any prompt is denied.
      permissionMode: "bypassPermissions",
      allowDangerouslySkipPermissions: true,
      permissionPrompts: "none",
    },
  });

  const emit = (event: AgentEvent) => {
    if (closed && event.type !== "session_ended") return;

    if (interrupting && event.type === "turn_failed") {
      interrupting = false;
      onEvent({ type: "turn_completed" });
      return;
    }

    if (event.type === "turn_completed") interrupting = false;
    onEvent(event);
  };

  void (async () => {
    try {
      for await (const message of conversation)
        for (const event of mapClaudeMessage(message, state)) emit(event);
    } catch (error) {
      emit({
        type: "turn_failed",
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      emit({ type: "session_ended" });
      closed = true;
    }
  })();

  return {
    send: (text) => queue.push(createUserMessage(text)),
    interrupt: async () => {
      interrupting = true;
      await conversation.interrupt();
    },
    close: () => {
      closed = true;
      queue.end();
      conversation.close();
    },
  };
};
