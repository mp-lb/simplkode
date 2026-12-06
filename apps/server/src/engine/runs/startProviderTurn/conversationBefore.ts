import type { Run, TurnItem } from "@mp-lb/simplcode-contracts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";

export type Conversation = ReadonlyArray<ProviderAdapter.ProviderAdapterConversationMessage>;

/**
 * The messages a thread held before `run`, oldest first, for a provider that keeps no history of
 * its own: what the user said and the agent answered in earlier runs that weren't rolled back.
 * Empty and failed answers are left out, as the model never gave them.
 */
export function conversationBefore(
  runs: ReadonlyArray<Pick<Run, "id" | "ordinal" | "status">>,
  run: Pick<Run, "ordinal">,
  history: ReadonlyArray<TurnItem>,
): Conversation {
  const earlier = new Set(
    runs
      .filter((source) => source.ordinal < run.ordinal && source.status !== "rolled_back")
      .map((source) => source.id),
  );
  return history.flatMap((item): Conversation => {
    if (item.runId === null || !earlier.has(item.runId)) return [];
    if (item.type === "user_message" && item.text.trim() !== "")
      return [{ role: "user" as const, text: item.text }];
    if (item.type === "assistant_message" && item.status !== "failed" && item.text.trim() !== "")
      return [{ role: "assistant" as const, text: item.text }];
    return [];
  });
}
