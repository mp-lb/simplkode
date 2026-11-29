import {
  NodeId,
  ThreadId,
  type OrchestrationV2TurnItem,
} from "@mp-lb/simplcode-contracts";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { toEntry } from "./toEntry.ts";
import { toSessionLineage } from "./toSessionLineage.ts";
import { toSubagentSessionStatus } from "./toSubagentSessionStatus.ts";
import { nativeSubagentParent } from "../engine/nativeSubagentParent.ts";

const parentThreadId = ThreadId.make("thread:parent");
const subagentLineage = {
  parentThreadId,
  relationshipToParent: "subagent" as const,
  rootThreadId: parentThreadId,
};

describe("subagent sessions", () => {
  it("names no parent for a top-level session, which takes messages", () => {
    expect(
      toSessionLineage({
        creationSource: "web",
        lineage: {
          parentThreadId: null,
          relationshipToParent: null,
          rootThreadId: parentThreadId,
        },
      }),
    ).toEqual({ parentId: null, takesMessages: true });
  });

  it("names the parent of a harness's own subagent, which takes no messages", () => {
    expect(
      toSessionLineage({
        creationSource: "provider",
        lineage: subagentLineage,
      }),
    ).toEqual({ parentId: parentThreadId, takesMessages: false });
  });

  it("names the parent of a delegated subagent, which takes messages", () => {
    expect(
      toSessionLineage({ creationSource: "mcp", lineage: subagentLineage }),
    ).toEqual({ parentId: parentThreadId, takesMessages: true });
  });

  it("links a subagent entry to its child session", () => {
    const now = DateTime.makeUnsafe("2026-11-29T00:00:00.000Z");
    const item = {
      id: "turn-item:task",
      threadId: parentThreadId,
      runId: null,
      nodeId: null,
      providerThreadId: null,
      providerTurnId: null,
      nativeItemRef: null,
      parentItemId: null,
      ordinal: 1,
      status: "completed",
      title: "Sum",
      startedAt: now,
      completedAt: now,
      updatedAt: now,
      type: "subagent",
      subagentId: NodeId.make("node:task"),
      origin: "app_owned",
      driver: "claudeAgent",
      providerInstanceId: "claudeAgent",
      childThreadId: ThreadId.make("thread:child"),
      prompt: "Work out 19 times 21.",
      result: "399",
    } as unknown as OrchestrationV2TurnItem;
    expect(toEntry(item, () => "")).toMatchObject({
      type: "tool",
      kind: "agent",
      detail: "399",
      childSessionId: "thread:child",
    });
    expect(
      toEntry(
        { ...item, childThreadId: null } as OrchestrationV2TurnItem,
        () => "",
      ),
    ).not.toHaveProperty("childSessionId");
  });

  it("runs a harness's own subagent while its task does, and idles it after", () => {
    for (const status of ["pending", "running", "waiting"] as const)
      expect(toSubagentSessionStatus(status, false)).toBe("running");
    for (const status of [
      "idle",
      "completed",
      "failed",
      "cancelled",
      "interrupted",
    ] as const)
      expect(toSubagentSessionStatus(status, false)).toBe("idle");
    expect(toSubagentSessionStatus("running", true)).toBe("waiting");
  });

  it("finds the parent of a harness's own subagent only", () => {
    expect(
      nativeSubagentParent({
        creationSource: "provider",
        lineage: subagentLineage,
      }),
    ).toBe(parentThreadId);
    expect(
      nativeSubagentParent({ creationSource: "mcp", lineage: subagentLineage }),
    ).toBeNull();
  });
});
