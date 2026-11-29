import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import type { Subagent, TurnItem } from "@mp-lb/simplcode-contracts";
import { mcpToolPresentation } from "@mp-lb/simplcode-provider-core/server/mcpToolPresentation";
import {
  acpContentBlockDisplayText,
  type AcpToolCallState,
  extractMcpToolCallIdentity,
  mergeToolCallState,
} from "../../runtimeModel.ts";
import { unknownRecord } from "../../clientPolicy.ts";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import {
  makeSubagentConversationArtifacts,
} from "@mp-lb/simplcode-provider-core/server/subagentProjection";
import type { ActiveAcpTurn } from "../sessionState.ts";
import {
  ACP_SUBAGENT_TRAILING_DRAIN_POLL_MS,
  ACP_SUBAGENT_TRANSCRIPT_POLL_MS,
  acpSubagentStatusBlocksTurnSettlement,
  acpSubagentTranscriptEntryFingerprint,
  type ActiveAcpSubagent,
  subagentTranscriptRepliesSettled,
} from "../subagents.ts";
import {
  buildAcpStandardToolTurnItem,
  completedAtForStatus,
  type ProjectedToolStatus,
  shouldPersistToolUpdate,
  stoppedToolStatus,
  toolStatus,
} from "../tools.ts";
import { ACP_SUBAGENT_TEXT_FLUSH_INTERVAL } from "../constants.ts";
import type { AcpSubagentTranscriptEntry } from "../flavor.ts";
import {
  acpMcpToolCallOutput,
  acpToolCallDiffPatch,
  appendToolContentText,
  commandExitCode,
  pathFromToolCall,
  structuredFileChanges,
  textFromUnknown,
} from "../toolResults.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionIds } from "./ids.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionEvents } from "./events.ts";

/**
 * Projecting subagent transcripts: their replies, notifications and tool calls, and following
 * them as they grow.
 */
export const makeAcpSessionSubagentTranscripts = (
  ctx: AcpSessionInput & AcpSessionIds & AcpSessionState & AcpSessionEvents,
) => {
  const {
    activeTurn,
    carryoverSubagents,
    driver,
    emitProviderEvent,
    flavor,
    providerMessageId,
    providerTurnItemId,
    resolveSubagentChildOrdinal,
    sessionScope,
    textEmissionPermit,
    trailingTranscriptDrains,
  } = ctx;
  const emitSubagentAssistant = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    text: string,
    mode: "append" | "replace" = "append",
    messageId?: string | null,
  ) {
    if (text.length === 0 && mode === "append") return;
    const nativeItemId = `${subagent.task.nativeTaskRef?.nativeId ?? subagent.task.id}:message:${messageId ?? "result"}`;
    const previous = subagent.assistantMessages.get(nativeItemId);
    const messageText = mode === "replace" ? text : `${previous ?? ""}${text}`;
    subagent.assistantMessages.set(nativeItemId, messageText);
    subagent.assistantText = messageText;
    if (mode === "append" && previous !== undefined) {
      if (subagent.pendingAssistantMessages.has(nativeItemId)) return;
      subagent.pendingAssistantMessages.add(nativeItemId);
      yield* writeSubagentAssistant(subagent, nativeItemId, true).pipe(
        Effect.delay(ACP_SUBAGENT_TEXT_FLUSH_INTERVAL),
        Effect.forkIn(sessionScope),
      );
      return;
    }
    subagent.pendingAssistantMessages.delete(nativeItemId);
    yield* writeSubagentAssistant(subagent, nativeItemId, false);
  });

  // Reads the pending set under the permit, so it also waits for a write in progress.
  const flushPendingSubagentAssistant = (subagent: ActiveAcpSubagent) =>
    Effect.suspend(() =>
      Effect.forEach(
        [...subagent.pendingAssistantMessages],
        (nativeItemId) => writeSubagentAssistantUnlocked(subagent, nativeItemId, true),
        { discard: true },
      ),
    );

  const flushSubagentAssistant = (subagent: ActiveAcpSubagent) =>
    textEmissionPermit.withPermit(flushPendingSubagentAssistant(subagent));

  const writeSubagentAssistant = (
    subagent: ActiveAcpSubagent,
    nativeItemId: string,
    onlyIfPending: boolean,
  ) =>
    textEmissionPermit.withPermit(
      writeSubagentAssistantUnlocked(subagent, nativeItemId, onlyIfPending),
    );

  const writeSubagentAssistantUnlocked = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    nativeItemId: string,
    onlyIfPending: boolean,
  ) {
    if (onlyIfPending && !subagent.pendingAssistantMessages.delete(nativeItemId)) return;
    const text = subagent.assistantMessages.get(nativeItemId);
    if (text === undefined) return;
    const now = yield* DateTime.now;
    const ordinal = resolveSubagentChildOrdinal(subagent, nativeItemId);
    const artifacts = makeSubagentConversationArtifacts({
      messageId: providerMessageId(nativeItemId),
      turnItemId: providerTurnItemId(nativeItemId),
      threadId: subagent.childThreadId,
      rootNodeId: subagent.childRootNodeId,
      providerThreadId: subagent.task.providerThreadId,
      providerTurnId: null,
      nativeItemRef: { driver, nativeId: nativeItemId, strength: "weak" },
      role: "assistant",
      text,
      ordinal,
      now,
    });
    yield* emitProviderEvent({ type: "message.updated", driver, message: artifacts.message });
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem: artifacts.turnItem,
    });
  });

  const projectSubagentNotification = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    notification: EffectAcpSchema.SessionNotification,
    owner: ActiveAcpTurn,
  ) {
    const update = notification.update;
    if (update.sessionUpdate === "agent_message_chunk") {
      const text = acpContentBlockDisplayText(update.content);
      if (text !== undefined) {
        yield* emitSubagentAssistant(subagent, text, "append", update.messageId);
      }
    } else if (update.sessionUpdate === "tool_call_content_chunk") {
      yield* projectSubagentTool(subagent, notification.sessionId, update, undefined, owner);
    } else if (update.sessionUpdate === "agent_message") {
      if (update.content === undefined) return;
      const text = (update.content ?? [])
        .flatMap((content) => {
          const display = acpContentBlockDisplayText(content);
          return display === undefined ? [] : [display];
        })
        .join("\n");
      yield* emitSubagentAssistant(subagent, text, "replace", update.messageId);
    }
  });

  const projectSubagentTool = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    sessionId: string,
    toolCall:
      | AcpToolCallState
      | Extract<EffectAcpSchema.SessionUpdate, { sessionUpdate: "tool_call_content_chunk" }>,
    projectedStatus?: ProjectedToolStatus,
    owner?: ActiveAcpTurn,
  ) {
    const nativeTaskId = subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id);
    const key =
      sessionId === subagent.childSessionId
        ? `${nativeTaskId}:tool:${toolCall.toolCallId}`
        : `${nativeTaskId}:session:${sessionId}:tool:${toolCall.toolCallId}`;
    const context = subagent.toolState;
    subagent.toolSessionIds.set(key, sessionId);
    const previous = context.tools.get(key);
    if ("sessionUpdate" in toolCall) {
      if (toolCall.content.type !== "content") return;
      const text = acpContentBlockDisplayText(toolCall.content.content);
      if (text === undefined || text.length === 0) return;
      toolCall = {
        toolCallId: toolCall.toolCallId,
        data: { content: appendToolContentText(previous?.data.content, text) },
      };
    }
    const merged = mergeToolCallState(previous, toolCall);
    projectedStatus ??= owner === undefined ? undefined : stoppedToolStatus(owner, merged);
    if (merged.status !== "failed") subagent.interruptedToolIds.delete(key);
    if (projectedStatus === "interrupted") subagent.interruptedToolIds.add(key);
    if (merged.status === "failed" && subagent.interruptedToolIds.has(key))
      projectedStatus = "interrupted";
    context.tools.set(key, merged);
    if (
      projectedStatus === undefined &&
      !shouldPersistToolUpdate(context, key, previous, merged, merged.status)
    )
      return;
    const mcpIdentity = extractMcpToolCallIdentity(merged);
    const now = yield* DateTime.now;
    const status = projectedStatus ?? toolStatus(merged.status);
    const startedAt = context.toolStartedAt.get(key) ?? now;
    context.toolStartedAt.set(key, startedAt);
    const ordinal = resolveSubagentChildOrdinal(subagent, key);
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver,
      turnItem: {
        id: providerTurnItemId(key),
        threadId: subagent.childThreadId,
        runId: null,
        nodeId: subagent.childRootNodeId,
        providerThreadId: subagent.task.providerThreadId,
        providerTurnId: null,
        nativeItemRef: { driver, nativeId: key, strength: "strong" },
        parentItemId: null,
        ordinal,
        status,
        title: merged.title ?? merged.kind ?? "Tool",
        startedAt,
        completedAt: completedAtForStatus(status, now),
        updatedAt: now,
        type: "dynamic_tool",
        ...(mcpIdentity === undefined
          ? {}
          : mcpToolPresentation({
              serverName: mcpIdentity.server,
              toolName: mcpIdentity.tool,
              source: unknownRecord(
                (
                  unknownRecord(unknownRecord(merged.data.rawOutput)?.result) ??
                  unknownRecord(merged.data.rawOutput)
                )?._meta,
              )?.source,
            })),
        toolName:
          mcpIdentity === undefined
            ? (merged.title ?? merged.kind ?? "Tool")
            : `${mcpIdentity.server}.${mcpIdentity.tool}`,
        input: merged.data.rawInput ?? null,
        output: merged.data.rawOutput ?? merged.data.content ?? null,
      },
    });
  });

  const terminalizeSubagentTools = Effect.fnUntraced(function* (subagent: ActiveAcpSubagent) {
    for (const [key, tool] of subagent.toolState.tools) {
      if (
        toolStatus(tool.status) !== "running" &&
        toolStatus(tool.status) !== "pending" &&
        toolStatus(tool.status) !== "waiting"
      )
        continue;
      const sessionId = subagent.toolSessionIds.get(key);
      if (sessionId !== undefined)
        yield* projectSubagentTool(
          subagent,
          sessionId,
          { ...tool, status: "failed" },
          "interrupted",
        );
    }
  });

  const projectSubagentTranscriptEntry = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    entry: AcpSubagentTranscriptEntry,
  ) {
    const fingerprint = acpSubagentTranscriptEntryFingerprint(entry);
    if (subagent.transcriptEntryFingerprints.get(entry.itemId) === fingerprint) {
      return false;
    }
    subagent.transcriptEntryFingerprints.set(entry.itemId, fingerprint);
    const nativeTaskId = subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id);
    const nativeItemId = `${subagent.rootSessionId}:${nativeTaskId}:transcript:${entry.itemId}`;
    const now = yield* DateTime.now;
    const startedAt =
      subagent.transcriptStartedAt.get(entry.itemId) ?? entry.createdAt ?? now;
    subagent.transcriptStartedAt.set(entry.itemId, startedAt);
    const ordinal = resolveSubagentChildOrdinal(subagent, nativeItemId);
    const nativeItemRef = {
      driver,
      nativeId: nativeItemId,
      strength: "strong" as const,
    };

    switch (entry.kind) {
      case "reasoning": {
        if (entry.status === "running") {
          subagent.transcriptOpenEntries.set(entry.itemId, entry);
        } else {
          subagent.transcriptOpenEntries.delete(entry.itemId);
        }
        yield* emitProviderEvent({
          type: "turn_item.updated",
          driver,
          turnItem: {
            id: providerTurnItemId(nativeItemId),
            threadId: subagent.childThreadId,
            runId: null,
            nodeId: subagent.childRootNodeId,
            providerThreadId: subagent.task.providerThreadId,
            providerTurnId: null,
            nativeItemRef,
            parentItemId: null,
            ordinal,
            status: entry.status,
            title: entry.title ?? "Thinking",
            startedAt,
            completedAt: entry.status === "completed" ? now : null,
            updatedAt: now,
            type: "reasoning",
            text: entry.text,
            streaming: entry.status === "running",
          },
        });
        return true;
      }
      case "assistant_message": {
        const artifacts = makeSubagentConversationArtifacts({
          messageId: providerMessageId(nativeItemId),
          turnItemId: providerTurnItemId(nativeItemId),
          threadId: subagent.childThreadId,
          rootNodeId: subagent.childRootNodeId,
          providerThreadId: subagent.task.providerThreadId,
          providerTurnId: null,
          nativeItemRef: { driver, nativeId: nativeItemId, strength: "weak" },
          role: "assistant",
          text: entry.text,
          ordinal,
          now: entry.createdAt ?? now,
        });
        subagent.assistantMessages.set(nativeItemId, entry.text);
        subagent.assistantText = entry.text;
        yield* emitProviderEvent({
          type: "message.updated",
          driver,
          message: artifacts.message,
        });
        yield* emitProviderEvent({
          type: "turn_item.updated",
          driver,
          turnItem: artifacts.turnItem,
        });
        return true;
      }
      case "user_message": {
        const artifacts = makeSubagentConversationArtifacts({
          senderThreadId: subagent.task.threadId,
          messageId: providerMessageId(nativeItemId),
          turnItemId: providerTurnItemId(nativeItemId),
          threadId: subagent.childThreadId,
          rootNodeId: subagent.childRootNodeId,
          providerThreadId: subagent.task.providerThreadId,
          providerTurnId: null,
          nativeItemRef: { driver, nativeId: nativeItemId, strength: "weak" },
          role: "user",
          text: entry.text,
          ordinal,
          now: entry.createdAt ?? now,
        });
        yield* emitProviderEvent({
          type: "message.updated",
          driver,
          message: artifacts.message,
        });
        yield* emitProviderEvent({
          type: "turn_item.updated",
          driver,
          turnItem: artifacts.turnItem,
        });
        return true;
      }
      case "error": {
        yield* emitProviderEvent({
          type: "turn_item.updated",
          driver,
          turnItem: {
            id: providerTurnItemId(nativeItemId),
            threadId: subagent.childThreadId,
            runId: null,
            nodeId: subagent.childRootNodeId,
            providerThreadId: subagent.task.providerThreadId,
            providerTurnId: null,
            nativeItemRef,
            parentItemId: null,
            ordinal,
            status: "failed",
            title: null,
            startedAt,
            completedAt: now,
            updatedAt: now,
            type: "error",
            failure: makeProviderFailure({
              class: "provider_error",
              message: entry.message,
            }),
          },
        });
        return true;
      }
      case "tool": {
        const toolCall = entry.toolCall;
        const status = entry.projectedStatus ?? toolStatus(toolCall.status);
        if (status === "running" || status === "pending" || status === "waiting") {
          subagent.transcriptOpenEntries.set(entry.itemId, entry);
        } else {
          subagent.transcriptOpenEntries.delete(entry.itemId);
        }
        const completedAt = completedAtForStatus(status, now);
        const title = toolCall.title ?? null;
        const base = {
          id: providerTurnItemId(nativeItemId),
          threadId: subagent.childThreadId,
          runId: null,
          nodeId: subagent.childRootNodeId,
          providerThreadId: subagent.task.providerThreadId,
          providerTurnId: null,
          nativeItemRef,
          parentItemId: null,
          ordinal,
          status,
          title,
          startedAt,
          completedAt,
          updatedAt: now,
        } as const;
        const rawInput = toolCall.data.rawInput;
        const rawOutput = toolCall.data.rawOutput ?? toolCall.data.content;
        const changes = structuredFileChanges(toolCall);
        const path = changes[0]?.path ?? pathFromToolCall(toolCall);
        const diffText =
          acpToolCallDiffPatch(toolCall.data.content) ?? textFromUnknown(rawOutput);
        const rawInputRecord = unknownRecord(rawInput);
        const inputVariant =
          typeof rawInputRecord?.variant === "string"
            ? rawInputRecord.variant.trim().toLowerCase()
            : "";
        const rawOutputRecord = unknownRecord(rawOutput);
        const outputCommand =
          typeof rawOutputRecord?.command === "string" &&
          rawOutputRecord.command.trim().length > 0
            ? rawOutputRecord.command.trim()
            : undefined;
        const monitorCommand =
          (typeof rawInputRecord?.command === "string" &&
          rawInputRecord.command.trim().length > 0
            ? rawInputRecord.command.trim()
            : undefined) ?? outputCommand;
        const outputIsBashResult =
          typeof rawOutputRecord?.type === "string" &&
          rawOutputRecord.type.trim().toLowerCase() === "bash" &&
          commandExitCode(rawOutput) !== undefined;
        const projectAsCommandExecution = inputVariant === "monitor" || outputIsBashResult;
        const mcpIdentity = extractMcpToolCallIdentity(toolCall);
        const turnItem: TurnItem =
          mcpIdentity !== undefined
            ? {
                ...base,
                ...mcpToolPresentation({
                  serverName: mcpIdentity.server,
                  toolName: mcpIdentity.tool,
                  source: unknownRecord(
                    (unknownRecord(rawOutputRecord?.result) ?? rawOutputRecord)?._meta,
                  )?.source,
                }),
                type: "dynamic_tool",
                toolName: `${mcpIdentity.server}.${mcpIdentity.tool}`,
                input:
                  mcpIdentity.input ??
                  unknownRecord(rawInputRecord?.arguments) ??
                  rawInputRecord ??
                  {},
                ...(rawOutput === undefined
                  ? {}
                  : { output: acpMcpToolCallOutput(rawOutput) }),
              }
            : buildAcpStandardToolTurnItem({
                base,
                toolCall,
                status,
                title,
                rawInput,
                rawInputRecord,
                rawOutput,
                changes,
                path,
                diffText,
                monitorCommand,
                projectAsCommandExecution,
                inputVariant,
              });
        yield* emitProviderEvent({ type: "turn_item.updated", driver, turnItem });
        return true;
      }
    }
  });

  const subagentSiblings = Effect.fnUntraced(function* (subagent: ActiveAcpSubagent) {
    const selfNativeId = subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id);
    const active = yield* Ref.get(activeTurn);
    const carryover = yield* Ref.get(carryoverSubagents);
    const pool = [...(active?.subagents.values() ?? []), ...(carryover?.subagents ?? [])];
    const seen = new Set<string>([selfNativeId]);
    const siblings: Array<{
      readonly nativeTaskId: string;
      readonly title: string | null;
      readonly prompt: string;
    }> = [];
    for (const candidate of pool) {
      if (candidate.rootSessionId !== subagent.rootSessionId) continue;
      const nativeTaskId =
        candidate.task.nativeTaskRef?.nativeId ?? String(candidate.task.id);
      if (seen.has(nativeTaskId)) continue;
      seen.add(nativeTaskId);
      siblings.push({
        nativeTaskId,
        title: candidate.task.title,
        prompt: candidate.task.prompt,
      });
    }
    return siblings;
  });

  const drainSubagentTranscript = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    finalize: boolean,
  ) {
    const readTranscript = flavor.readSubagentTranscript;
    if (readTranscript === undefined) return false;
    return yield* subagent.transcriptDrainPermit.withPermit(
      Effect.gen(function* () {
        const nativeTaskId =
          subagent.task.nativeTaskRef?.nativeId ?? String(subagent.task.id);
        const siblings = yield* subagentSiblings(subagent);
        const entries = yield* readTranscript({
          sessionId: subagent.rootSessionId,
          nativeTaskId,
          childSessionId: subagent.childSessionId,
          launch: { title: subagent.task.title, prompt: subagent.task.prompt },
          siblings,
          finalize,
        }).pipe(
          Effect.catchCause(() =>
            Effect.succeed([] as ReadonlyArray<AcpSubagentTranscriptEntry>),
          ),
        );
        let changed = false;
        const seenIds = new Set<string>();
        for (const entry of entries) {
          seenIds.add(entry.itemId);
          if (yield* projectSubagentTranscriptEntry(subagent, entry)) {
            changed = true;
          }
        }
        if (entries.length > 0) {
          for (const entry of entries) {
            subagent.lastTranscriptEntryKinds.set(entry.childKey ?? "", entry.kind);
          }
        }
        if (finalize && subagent.transcriptOpenEntries.size > 0) {
          // Settle open entries that scrolled out of the transcript tail cap before finishing.
          for (const [itemId, openEntry] of subagent.transcriptOpenEntries) {
            if (seenIds.has(itemId)) continue;
            const settled: AcpSubagentTranscriptEntry =
              openEntry.kind === "reasoning"
                ? { ...openEntry, status: "completed" }
                : openEntry.kind === "tool"
                  ? {
                      ...openEntry,
                      toolCall: { ...openEntry.toolCall, status: "failed" },
                      projectedStatus: "interrupted",
                    }
                  : openEntry;
            if (yield* projectSubagentTranscriptEntry(subagent, settled)) {
              changed = true;
            }
            subagent.transcriptOpenEntries.delete(itemId);
          }
        }
        return changed;
      }),
    );
  });

  const stopSubagentTranscriptFollower = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
  ) {
    const stop = subagent.transcriptFollowerStop;
    if (stop !== undefined) {
      yield* Deferred.succeed(stop, undefined).pipe(Effect.ignore);
    }
    const trailingStop = subagent.transcriptTrailingDrainStop;
    if (trailingStop !== undefined) {
      yield* Deferred.succeed(trailingStop, undefined).pipe(Effect.ignore);
    }
  });

  // Starts before the terminal status is emitted, so the run never sees it without this drain pending.
  const startSubagentTrailingTranscriptDrain = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
    status: Subagent["status"],
  ) {
    if (
      flavor.readSubagentTranscript === undefined ||
      subagent.transcriptTrailingDrainStarted ||
      (status !== "idle" && status !== "completed") ||
      subagentTranscriptRepliesSettled(subagent)
    ) {
      return;
    }
    subagent.transcriptTrailingDrainStarted = true;
    trailingTranscriptDrains.add(subagent);
    const stop = yield* Deferred.make<void>();
    subagent.transcriptTrailingDrainStop = stop;
    yield* Effect.gen(function* () {
      for (const pollMs of ACP_SUBAGENT_TRAILING_DRAIN_POLL_MS) {
        const stopped = yield* Deferred.await(stop).pipe(
          Effect.as(true),
          Effect.timeoutOrElse({
            duration: Duration.millis(pollMs),
            orElse: () => Effect.succeed(false),
          }),
        );
        if (stopped) break;
        if (subagent.task.status !== "idle" && subagent.task.status !== "completed") break;
        const changed = yield* drainSubagentTranscript(subagent, true);
        if (changed && subagent.task.result === null && subagent.assistantText.length > 0) {
          const now = yield* DateTime.now;
          subagent.task = {
            ...subagent.task,
            result: subagent.assistantText,
            updatedAt: now,
          };
          yield* emitProviderEvent({
            type: "subagent.updated",
            driver,
            subagent: subagent.task,
          });
        }
        if (subagentTranscriptRepliesSettled(subagent)) break;
      }
    }).pipe(
      Effect.ignoreCause,
      // Re-emitting the settled subagent makes the run re-check its pending work.
      Effect.ensuring(
        Effect.suspend(() => {
          trailingTranscriptDrains.delete(subagent);
          return emitProviderEvent({
            type: "subagent.updated",
            driver,
            subagent: subagent.task,
          });
        }).pipe(Effect.ignoreCause),
      ),
      Effect.forkIn(sessionScope),
    );
  });

  const startSubagentTranscriptFollower = Effect.fnUntraced(function* (
    subagent: ActiveAcpSubagent,
  ) {
    if (flavor.readSubagentTranscript === undefined || subagent.transcriptFollowerStarted) {
      return;
    }
    subagent.transcriptFollowerStarted = true;
    const stop = yield* Deferred.make<void>();
    subagent.transcriptFollowerStop = stop;
    yield* Effect.gen(function* () {
      let idleStep = 0;
      while (acpSubagentStatusBlocksTurnSettlement(subagent.task.status)) {
        const changed = yield* drainSubagentTranscript(subagent, false);
        idleStep = changed
          ? 0
          : Math.min(idleStep + 1, ACP_SUBAGENT_TRANSCRIPT_POLL_MS.length - 1);
        if (!acpSubagentStatusBlocksTurnSettlement(subagent.task.status)) break;
        const pollMs = ACP_SUBAGENT_TRANSCRIPT_POLL_MS[idleStep] ?? 5_000;
        const stopped = yield* Deferred.await(stop).pipe(
          Effect.as(true),
          Effect.timeoutOrElse({
            duration: Duration.millis(pollMs),
            orElse: () => Effect.succeed(false),
          }),
        );
        if (stopped) break;
      }
    }).pipe(Effect.ignoreCause, Effect.forkIn(sessionScope));
  });
  return {
    emitSubagentAssistant,
    flushPendingSubagentAssistant,
    flushSubagentAssistant,
    writeSubagentAssistant,
    writeSubagentAssistantUnlocked,
    projectSubagentNotification,
    projectSubagentTool,
    terminalizeSubagentTools,
    projectSubagentTranscriptEntry,
    subagentSiblings,
    drainSubagentTranscript,
    stopSubagentTranscriptFollower,
    startSubagentTrailingTranscriptDrain,
    startSubagentTranscriptFollower,
  };
};

export type AcpSessionSubagentTranscripts = ReturnType<typeof makeAcpSessionSubagentTranscripts>;
