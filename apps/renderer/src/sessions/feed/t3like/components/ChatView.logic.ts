import { type SessionPhase } from "../types";

// Modified from T3 Code: only whether the timeline shows the session working.
// The rest of the chat view's logic (the composer, drafts, sending, previews)
// is not ported.

export function deriveTimelineWorking(input: {
  readonly phase: SessionPhase;
  readonly isSendBusy: boolean;
  readonly isCompacting: boolean;
  readonly runlessWorkStartedAt: string | null;
}): boolean {
  return (
    input.phase === "connecting" ||
    input.phase === "running" ||
    input.isSendBusy ||
    input.isCompacting ||
    input.runlessWorkStartedAt !== null
  );
}
