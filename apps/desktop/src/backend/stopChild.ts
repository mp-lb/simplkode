type StoppableChild = {
  readonly exitCode: number | null;
  readonly signalCode: NodeJS.Signals | null;
  kill(signal?: NodeJS.Signals | number): boolean;
  once(event: "exit", listener: () => void): unknown;
  off(event: "exit", listener: () => void): unknown;
};

/**
 * Asks a child process to exit with SIGTERM and waits for it to finish so its
 * file locks are released before the app quits (or restarts after an update).
 * Falls back to SIGKILL after `graceMs` so shutdown can never hang.
 */
export const stopChild = (
  child: StoppableChild | null,
  { graceMs = 5_000, killWaitMs = 1_000 } = {},
): Promise<void> => {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let killTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      clearTimeout(graceTimer);
      clearTimeout(killTimer);
      child.off("exit", finish);
      resolve();
    };

    child.once("exit", finish);

    const graceTimer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {
        finish();
        return;
      }

      killTimer = setTimeout(finish, killWaitMs);
    }, graceMs);

    try {
      child.kill("SIGTERM");
    } catch {
      finish();
    }
  });
};
