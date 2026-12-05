import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { stopChild } from "./stopChild";

class FakeChild extends EventEmitter {
  exitCode: number | null = null;
  signalCode: NodeJS.Signals | null = null;
  signals: Array<NodeJS.Signals | number | undefined> = [];

  kill = (signal?: NodeJS.Signals | number) => {
    this.signals.push(signal);
    return true;
  };
}

describe("stopChild", () => {
  it("resolves immediately when the child is null or already exited", async () => {
    await expect(stopChild(null)).resolves.toBeUndefined();

    const child = new FakeChild();
    child.exitCode = 0;
    await expect(stopChild(child)).resolves.toBeUndefined();
    expect(child.signals).toEqual([]);
  });

  it("sends SIGTERM and waits until the child exits", async () => {
    const child = new FakeChild();
    let settled = false;

    const promise = stopChild(child, { graceMs: 1_000 }).then(() => {
      settled = true;
    });

    expect(child.signals).toEqual(["SIGTERM"]);
    await Promise.resolve();
    expect(settled).toBe(false);

    child.exitCode = 0;
    child.emit("exit", 0, null);
    await promise;
    expect(settled).toBe(true);
    expect(child.signals).toEqual(["SIGTERM"]);
  });

  it("escalates to SIGKILL when SIGTERM times out", async () => {
    vi.useFakeTimers();

    try {
      const child = new FakeChild();
      const promise = stopChild(child, { graceMs: 500, killWaitMs: 200 });

      expect(child.signals).toEqual(["SIGTERM"]);

      await vi.advanceTimersByTimeAsync(500);
      expect(child.signals).toEqual(["SIGTERM", "SIGKILL"]);

      child.signalCode = "SIGKILL";
      child.emit("exit", null, "SIGKILL");
      await promise;
    } finally {
      vi.useRealTimers();
    }
  });
});
