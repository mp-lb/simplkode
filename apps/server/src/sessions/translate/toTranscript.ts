import {
  SessionId,
  type Entry,
  type Transcript,
} from "@mp-lb/simplcode-sessions";
import type {
  ChatAttachment,
  OrchestrationV2ThreadProjection,
} from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";
import { busyStatuses } from "./busyStatuses.ts";
import { runtimeModeToAccess } from "./runtimeModeToAccess.ts";
import { toEntry } from "./toEntry.ts";
import { toModelChoice } from "./toModelChoice.ts";
import { toPendingRequests } from "./toPendingRequests.ts";
import { toSessionLineage } from "./toSessionLineage.ts";
import { toSessionStatus } from "./toSessionStatus.ts";

/** A session's transcript from the engine's thread projection. */
export const toTranscript = (
  projection: OrchestrationV2ThreadProjection,
  attachmentUrl: (attachment: ChatAttachment) => string,
): Transcript => {
  const { thread } = projection;
  const requests = toPendingRequests(projection);
  const busyRun = projection.runs.find((run) => busyStatuses.has(run.status));

  return {
    session: {
      id: SessionId.make(thread.id),
      title: thread.title,
      status: toSessionStatus(busyRun?.status ?? "idle", requests.length > 0),
      model: toModelChoice(thread.modelSelection),
      access: runtimeModeToAccess(thread.runtimeMode),
      ...toSessionLineage(thread),
      createdAt: DateTime.formatIso(thread.createdAt),
      updatedAt: DateTime.formatIso(thread.updatedAt),
    },
    entries: projection.visibleTurnItems.flatMap((row): Entry[] => {
      const entry = toEntry(row.item, attachmentUrl);
      return entry === null ? [] : [entry];
    }),
    requests,
  };
};
