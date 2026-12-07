import type { ProviderAdapterConversationMessage } from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ChatTurn } from "../../api/ChatTurn.ts";

/**
 * What a turn sends the model: the thread's conversation so far, then the
 * new message. Back-to-back messages from the same side (say, a question
 * whose answer failed, then the next one) are joined, as some APIs want
 * turns to alternate.
 */
export const toChatTurns = (
  conversation: ReadonlyArray<ProviderAdapterConversationMessage>,
  prompt: string,
): ReadonlyArray<ChatTurn> =>
  [...conversation, { role: "user" as const, text: prompt }].reduce<
    Array<ChatTurn>
  >((turns, message) => {
    const last = turns.at(-1);

    if (last?.role === message.role) {
      turns[turns.length - 1] = {
        role: last.role,
        text: `${last.text}\n\n${message.text}`,
      };
    } else {
      turns.push({ role: message.role, text: message.text });
    }

    return turns;
  }, []);
