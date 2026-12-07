import { SessionId, type Session } from "@mp-lb/simplcode-sessions";
import type { ThreadShell } from "@mp-lb/simplcode-contracts";
import { backgroundWorkHoldsCompletion } from "@mp-lb/simplcode-shared/enginePendingBackgroundWork";
import * as DateTime from "effect/DateTime";
import { runtimeModeToAccess } from "./runtimeModeToAccess.ts";
import { toModelChoice } from "./toModelChoice.ts";
import { toSessionLineage } from "./toSessionLineage.ts";
import { toSessionStatus } from "./toSessionStatus.ts";
import { waitsOnUserKinds } from "./waitsOnUserKinds.ts";

/** A session's summary from the engine's thread shell. */
export const toSession = (thread: ThreadShell): Session => ({
  id: SessionId.make(thread.id),
  title: thread.title,
  status: toSessionStatus(
    thread.status,
    thread.pendingRuntimeRequest !== null &&
      waitsOnUserKinds.has(thread.pendingRuntimeRequest.kind),
    backgroundWorkHoldsCompletion(thread.pendingBackgroundTasks ?? []),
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
