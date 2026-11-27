import type { Session } from "@mp-lb/simplcode-sessions";
import {
  ORCHESTRATION_V2_WS_METHODS,
  type OrchestrationV2ShellStreamItem,
  type OrchestrationV2ThreadShell,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { toSession } from "../translate/toSession.ts";
import { batchWithin } from "./batchWithin.ts";

/** Applies one item of the engine's shell stream to the active threads. */
const applyShellItem = (
  threads: Map<string, OrchestrationV2ThreadShell>,
  item: OrchestrationV2ShellStreamItem,
) => {
  if (item.kind === "snapshot") {
    threads.clear();
    for (const thread of item.snapshot.threads) threads.set(thread.id, thread);
  } else if (item.kind === "thread.updated") {
    if (item.location === "active") threads.set(item.thread.id, item.thread);
    else threads.delete(item.thread.id);
  } else if (item.kind === "thread.removed") {
    threads.delete(item.threadId);
  }
};

/** Every session, most recently active first, re-sent whenever any changes. */
export const listSessions = (
  deps: SessionsDeps,
): Stream.Stream<ReadonlyArray<Session>> =>
  Stream.suspend(() => {
    const threads = new Map<string, OrchestrationV2ThreadShell>();

    return deps.engine(ORCHESTRATION_V2_WS_METHODS.subscribeShell, {}).pipe(
      batchWithin,
      Stream.map((items) => {
        for (const item of items) applyShellItem(threads, item);
        return [...threads.values()]
          .map(toSession)
          .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      }),
      Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      Stream.orDie,
    );
  }).pipe(Stream.withSpan("sessions.list"), Stream.tapCause(Effect.logError));
