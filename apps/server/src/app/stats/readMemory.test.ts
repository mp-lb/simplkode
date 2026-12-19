// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOS from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readMemory } from "./readMemory.ts";

vi.mock("node:os", { spy: true });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("readMemory", () => {
  it("counts reclaimable memory on a Mac with only 1% free", () => {
    vi.spyOn(NodeOS, "platform").mockReturnValue("darwin");
    vi.spyOn(NodeOS, "totalmem").mockReturnValue(100);
    vi.spyOn(NodeOS, "freemem").mockReturnValue(1);
    const available = vi.spyOn(process, "availableMemory").mockReturnValue(21);

    expect(readMemory()).toEqual({ usedBytes: 79, totalBytes: 100 });
    available.mockReturnValue(10);
    expect(readMemory()).toEqual({ usedBytes: 90, totalBytes: 100 });
  });

  it.each(["linux", "win32"] as const)(
    "keeps the system reading on %s even if the process has a lower limit",
    (platform) => {
      vi.spyOn(NodeOS, "platform").mockReturnValue(platform);
      vi.spyOn(NodeOS, "totalmem").mockReturnValue(100);
      vi.spyOn(NodeOS, "freemem").mockReturnValue(30);
      vi.spyOn(process, "availableMemory").mockReturnValue(5);

      expect(readMemory()).toEqual({ usedBytes: 70, totalBytes: 100 });
    },
  );
});
