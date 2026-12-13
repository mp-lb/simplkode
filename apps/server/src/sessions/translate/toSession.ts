import { SessionId, type Session } from "@mp-lb/simplkode-sessions";
import type { ThreadShell } from "@mp-lb/simplkode-contracts";
import * as DateTime from "effect/DateTime";
import { runtimeModeToAccess } from "./runtimeModeToAccess.ts";
import { toModelChoice } from "./toModelChoice.ts";
import { toSessionLineage } from "./toSessionLineage.ts";
import { toSessionActivity } from "./toSessionActivity.ts";
import { waitsOnUser } from "./waitsOnUser.ts";

/** A session's summary from the engine's thread shell. */
export const toSession = (thread: ThreadShell): Session => ({
  id: SessionId.make(thread.id),
  title: thread.title,
  ...toSessionActivity(
    thread.status,
    waitsOnUser(thread.pendingRuntimeRequest),
    thread.pendingBackgroundTasks ?? [],
  ),
  model: toModelChoice(thread.modelSelection),
  access: runtimeModeToAccess(thread.runtimeMode),
  ...toSessionLineage(thread),
  lastReplyAt: thread.latestRunCompletedAt
    ? DateTime.formatIso(thread.latestRunCompletedAt)
    : null,
  lastMessagedAt: thread.latestUserAuthoredMessageAt
    ? DateTime.formatIso(thread.latestUserAuthoredMessageAt)
    : null,
  createdAt: DateTime.formatIso(thread.createdAt),
  updatedAt: DateTime.formatIso(thread.updatedAt),
});
