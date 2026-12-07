import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CliError } from "./CliError.ts";

/** How to reach a running server: its address and the CLI's sign-in token. */
export interface ServerAddress {
  readonly httpBaseUrl: string;
  readonly token: string;
}

const readOptional = (path: string) => {
  try {
    return readFileSync(path);
  } catch {
    return null;
  }
};

/** The server's `server-runtime.json`, or null when it's missing or unreadable. */
const readRuntimeState = (path: string) => {
  const runtime = readOptional(path);
  if (!runtime) return null;

  try {
    return JSON.parse(runtime.toString("utf8")) as {
      readonly pid?: unknown;
      readonly origin?: unknown;
    };
  } catch {
    return null;
  }
};

const isRunning = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: it's running, as another user.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
};

/**
 * Finds the server running from `stateDir`: `server-runtime.json` gives its
 * port and process, `secrets/cli-token.bin` the CLI's token (sent as hex).
 * Fails with a `CliError` saying what to do when the app isn't running or
 * is too old for the CLI.
 */
export const findServer = (stateDir: string): ServerAddress => {
  const state = readRuntimeState(join(stateDir, "server-runtime.json"));
  if (
    !state ||
    typeof state.pid !== "number" ||
    typeof state.origin !== "string" ||
    !isRunning(state.pid)
  )
    throw new CliError(
      `simplkode isn't running (no server found in ${stateDir}). Open the app and try again.`,
    );
  const token = readOptional(join(stateDir, "secrets", "cli-token.bin"));
  if (!token || token.length === 0)
    throw new CliError(
      "This version of simplkode doesn't accept the CLI yet. Update the app, restart it and try again.",
    );
  return { httpBaseUrl: state.origin, token: token.toString("hex") };
};
