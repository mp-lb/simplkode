// Simplcode dev tool (not from T3 Code).
import type { Transcript } from "@mp-lb/simplcode-sessions";

/** The agent is idle and has finished at least one reply. */
export const isFinished = (transcript: Transcript) =>
  transcript.session.status === "idle" &&
  transcript.entries.some(
    (entry) => entry.type === "assistant" && !entry.streaming,
  );
