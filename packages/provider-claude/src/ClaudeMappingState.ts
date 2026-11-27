/** What the mapper remembers between Claude messages within one session. */
export type ClaudeMappingState = {
  /** The assistant message currently streaming. */
  streamingMessageId: string | undefined;
  /** Text already completed per assistant message; Claude sends one block at a time. */
  completedText: Map<string, string>;
};

export const createClaudeMappingState = (): ClaudeMappingState => ({
  streamingMessageId: undefined,
  completedText: new Map(),
});
