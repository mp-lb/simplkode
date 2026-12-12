import type { ThreadProjection } from "@mp-lb/simplkode-contracts";
import { describe, expect, it } from "vite-plus/test";
import { rewindProgress, rewindWitness } from "./rewindProgress.ts";

const projection = (
  runs: ReadonlyArray<{ id: string; ordinal: number; status: string }>,
  rollbackFailure?: { requestId: string; message: string },
) =>
  ({
    thread: { rollbackFailure },
    runs,
  }) as unknown as ThreadProjection;

describe("rewindWitness", () => {
  it("is the latest settled run after the target", () => {
    const runs = [
      { id: "r1", ordinal: 1, status: "completed" },
      { id: "r2", ordinal: 2, status: "completed" },
      { id: "r3", ordinal: 3, status: "interrupted" },
      { id: "r4", ordinal: 4, status: "queued" },
    ];
    expect(rewindWitness(projection(runs), 1)?.id).toBe("r3");
  });

  it("counts a run already rolled back, so a retry finds it", () => {
    const runs = [
      { id: "r1", ordinal: 1, status: "completed" },
      { id: "r2", ordinal: 2, status: "rolled_back" },
    ];
    expect(rewindWitness(projection(runs), 1)?.id).toBe("r2");
  });

  it("is absent when nothing follows the target", () => {
    const runs = [{ id: "r1", ordinal: 1, status: "completed" }];
    expect(rewindWitness(projection(runs), 1)).toBeUndefined();
  });
});

describe("rewindProgress", () => {
  it("waits until the witness is rolled back", () => {
    const runs = [{ id: "r2", ordinal: 2, status: "completed" }];
    expect(rewindProgress(projection(runs), "c1", "r2")._tag).toBe("pending");
    const rolledBack = [{ id: "r2", ordinal: 2, status: "rolled_back" }];
    expect(rewindProgress(projection(rolledBack), "c1", "r2")._tag).toBe(
      "done",
    );
  });

  it("fails with the engine's reason for this request only", () => {
    const runs = [{ id: "r2", ordinal: 2, status: "completed" }];
    const failure = { requestId: "c1", message: "No session" };
    expect(rewindProgress(projection(runs, failure), "c1", "r2")).toEqual({
      _tag: "failed",
      message: "No session",
    });
    expect(rewindProgress(projection(runs, failure), "c2", "r2")._tag).toBe(
      "pending",
    );
  });
});
