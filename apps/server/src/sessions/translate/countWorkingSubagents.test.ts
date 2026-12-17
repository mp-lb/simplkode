import { ThreadId, type ThreadShell } from "@mp-lb/simplkode-contracts";
import { expect, it } from "vite-plus/test";
import { countWorkingSubagents } from "./countWorkingSubagents.ts";

it("counts running delegates and distinct native descendants under their root", () => {
  const root = ThreadId.make("root");
  const delegate = ThreadId.make("delegate");
  const native = ThreadId.make("native");
  const blocked = ThreadId.make("blocked");
  const child = (id: ThreadId, creationSource = "mcp", status = "running") =>
    ({
      id,
      lineage: { rootThreadId: root, parentThreadId: root, relationshipToParent: "subagent" },
      creationSource,
      status,
      pendingRuntimeRequest: id === blocked ? { kind: "user_input" } : null,
    }) as ThreadShell;
  const task = { parentThreadId: delegate, childThreadId: native };
  const counts = countWorkingSubagents({
    schemaVersion: 1,
    snapshotSequence: 1,
    threads: [
      child(delegate),
      child(native, "provider", "idle"),
      child(blocked, "provider"),
      child(ThreadId.make("finished"), "mcp", "completed"),
    ],
    archivedThreads: [],
    activeNativeSubagents: [task, task, { ...task, childThreadId: blocked }],
  });
  expect(counts).toEqual(new Map([[root, 2]]));
});
