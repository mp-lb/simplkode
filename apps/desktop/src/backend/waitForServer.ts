/** Polls the server's environment descriptor until it answers. */
export const waitForServer = async (
  httpBaseUrl: string,
  {
    timeoutMs = 60_000,
    intervalMs = 25,
    signal,
  }: { timeoutMs?: number; intervalMs?: number; signal?: AbortSignal } = {},
) => {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline && !signal?.aborted) {
    try {
      const response = await fetch(
        `${httpBaseUrl}/.well-known/simplkode/environment`,
        { signal },
      );

      if (response.ok) return;
    } catch {
      // Not listening yet, or aborted.
    }

    if (signal?.aborted) break;

    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, intervalMs);

      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };

      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  if (signal?.aborted) throw new Error("Stopped waiting for the local server.");
  throw new Error("The local server didn't start in time.");
};
