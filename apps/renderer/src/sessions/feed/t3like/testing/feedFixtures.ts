import type {
  ProjectedTurnItem,
  ProviderSession,
  ProviderTurn,
  Run,
  TurnItem,
} from "@mp-lb/simplcode-contracts"
import * as DateTime from "effect/DateTime"

/** A time on the test day, `second` seconds after 10:00. */
export const at = (second: number) =>
  DateTime.makeUnsafe(`2026-12-03T10:00:${String(second).padStart(2, "0")}Z`)

/** The ISO form of `at(second)`. */
export const iso = (second: number) => DateTime.formatIso(at(second))

/** Run r1 on Claude's default instance, started at 0s; override the rest. */
export const makeRun = (fields: Partial<Record<keyof Run, unknown>>) =>
  ({
    id: "r1",
    threadId: "t1",
    ordinal: 1,
    providerInstanceId: "claudeAgent",
    providerThreadId: null,
    userMessageId: "m-user",
    rootNodeId: "n1",
    activeAttemptId: "a1",
    status: "running",
    requestedAt: at(0),
    startedAt: at(0),
    completedAt: null,
    checkpointId: null,
    contextHandoffId: null,
    ...fields,
  }) as unknown as Run

/** A Claude session for the thread, in the given startup phase. */
export const makeProviderSession = (startupPhase?: string) =>
  ({
    id: "ps1",
    driver: "claudeAgent",
    providerInstanceId: "claudeAgent",
    status: "running",
    ...(startupPhase === undefined ? {} : { startupPhase }),
    lastError: null,
  }) as unknown as ProviderSession

/** Attempt a1's provider turn. */
export const makeProviderTurn = (status: ProviderTurn["status"]) =>
  ({
    id: "pt1",
    providerThreadId: "pth1",
    nodeId: "n1",
    runAttemptId: "a1",
    ordinal: 1,
    status,
  }) as unknown as ProviderTurn

/** A visible turn item of run r1's root node at `second`, with the fields given. */
export const makeTurnItem = (
  second: number,
  item: { id: string; type: TurnItem["type"] } & Record<string, unknown>
) =>
  ({
    position: second,
    visibility: "local",
    sourceThreadId: "t1",
    sourceItemId: item.id,
    item: {
      threadId: "t1",
      runId: "r1",
      nodeId: "n1",
      providerThreadId: null,
      providerTurnId: null,
      nativeItemRef: null,
      parentItemId: null,
      ordinal: second,
      status: "completed",
      title: null,
      startedAt: at(second),
      completedAt: at(second),
      updatedAt: at(second),
      ...item,
    },
  }) as unknown as ProjectedTurnItem

/** The user's prompt that starts run r1. */
export const prompt = makeTurnItem(0, {
  id: "i-user",
  type: "user_message",
  messageId: "m-user",
  inputIntent: "turn_start",
  createdBy: "user",
  creationSource: "user",
  text: "Hi",
  attachments: [],
})

/** A shell command run r1 ran at `second`. */
export const command = (
  second: number,
  status: TurnItem["status"] = "completed"
) =>
  makeTurnItem(second, {
    id: `i-command-${second}`,
    type: "command_execution",
    status,
    providerTurnId: "pt1",
    input: `ls ${second}`,
    exitCode: status === "completed" ? 0 : undefined,
    completedAt: status === "completed" ? at(second) : null,
  })

/** Run r1's final reply at `second`. */
export const reply = (second: number) =>
  makeTurnItem(second, {
    id: "i-reply",
    type: "assistant_message",
    messageId: "m-reply",
    providerTurnId: "pt1",
    text: "Done",
    streaming: false,
  })
