import { afterEach, describe, expect, it, vi } from "vitest";
import { waitForServer } from "./waitForServer";

describe("waitForServer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resolves once the environment endpoint answers ok", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    await waitForServer("http://127.0.0.1:4321", { intervalMs: 5 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:4321/.well-known/simplkode/environment",
      expect.objectContaining({ signal: undefined }),
    );
  });

  it("stops polling immediately when aborted", async () => {
    const controller = new AbortController();

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => {
        controller.abort();
        throw new Error("ECONNREFUSED");
      });

    await expect(
      waitForServer("http://127.0.0.1:4321", {
        intervalMs: 1_000,
        signal: controller.signal,
      }),
    ).rejects.toThrow("Stopped waiting for the local server.");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
