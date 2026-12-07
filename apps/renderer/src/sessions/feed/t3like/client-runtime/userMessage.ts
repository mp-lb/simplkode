import {
  type Actor as OrchestrationV2Actor,
  type CreationSource as OrchestrationV2CreationSource,
  type IdleCompaction as OrchestrationV2IdleCompaction,
} from "@mp-lb/simplkode-contracts";
import { msg } from "gt-i18n";

// Modified from T3 Code: guest messages, scheduled tasks (and their legacy
// automation prefix) and composer context references are cut, so a user
// message's text shows as sent and only agents attribute it. File cards come
// with the rows that show them.

/** The working row while T3 Code's own compaction runs. */
export const IDLE_COMPACTING_LABELS = {
  beforeCacheExpires: msg("Compacting before the cache expires…"),
  onReturn: msg("Compacting…"),
} satisfies Record<OrchestrationV2IdleCompaction, string>;

/** Leads the finished compaction's token counts, in place of "Context compacted". */
export const IDLE_COMPACTION_TITLES = {
  beforeCacheExpires: msg("Auto-compacted before cache expiry"),
  onReturn: msg("Context compacted before sending"),
} satisfies Record<OrchestrationV2IdleCompaction, string>;

export function resolveUserMessagePresentation(message: {
  readonly id?: string;
  readonly role: string;
  readonly text: string;
  readonly createdBy?: OrchestrationV2Actor;
  readonly creationSource?: OrchestrationV2CreationSource;
}): {
  readonly text: string;
  readonly attribution: "agent" | "t3code" | null;
} {
  if (message.role !== "user") {
    return { text: message.text, attribution: null };
  }
  return {
    text: message.text,
    attribution:
      message.createdBy !== "agent"
        ? null
        : message.creationSource === "server"
          ? "t3code"
          : "agent",
  };
}
