/** Polls the server's environment descriptor until it answers. */
export const waitForServer = async (
  httpBaseUrl: string,
  { timeoutMs = 60_000, intervalMs = 250 } = {},
) => {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(
        `${httpBaseUrl}/.well-known/simplcode/environment`,
      );

      if (response.ok) return;
    } catch {
      // Not listening yet.
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error("The local server didn't start in time.");
};
