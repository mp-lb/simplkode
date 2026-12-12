import { homedir } from "node:os";
import { dirname, join } from "node:path";
import * as Effect from "effect/Effect";
import { callApp } from "../callApp.ts";
import { canOpenBrowser } from "../canOpenBrowser.ts";
import { findServer } from "../findServer.ts";
import { formatFleet } from "../formatFleet.ts";
import { readFleet } from "../readFleet.ts";
import { signInFleet } from "../signInFleet.ts";
import { startServer } from "../startServer.ts";

/**
 * `simplkode up`: runs this computer headless, with no desktop app, so the
 * fleet can drive its chats from elsewhere. It starts the server with the
 * desktop app's home and data folder (so the two never run at once), or
 * with `home` and a data folder inside it when one is given, signs
 * in when it isn't yet and there's someone at the terminal, and keeps
 * running until stopped.
 */
export const up = async (input: {
  readonly stateDir: string;
  readonly home: string | undefined;
  readonly dev: boolean;
}) => {
  const server = await startServer({
    home: dirname(input.stateDir),
    dataDir: input.home
      ? join(input.home, "data")
      : join(homedir(), "Documents", input.dev ? "simplkode dev" : "simplkode"),
  });

  let stopping = false;

  const stop = () => {
    stopping = true;
    void server.stop();
  };

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  try {
    const address = findServer(input.stateDir);

    const state = await callApp(
      address,
      (app) =>
        Effect.gen(function* () {
          const now = yield* readFleet(app);
          if (now.account.user || !process.stdin.isTTY) return now;
          yield* signInFleet(app, canOpenBrowser());
          yield* Effect.sleep("2 seconds");
          return yield* readFleet(app);
        }),
      { patient: true },
    );

    process.stdout.write(formatFleet(state));
    process.stderr.write(
      `\nsimplkode is up at ${server.httpBaseUrl}. Logs: ${server.logs}. Ctrl+C stops it.\n`,
    );
  } catch (error) {
    await server.stop();
    // Stopped while signing in: nothing went wrong.
    if (stopping) return;
    throw error;
  }

  const code = await server.exited;
  if (!stopping && code !== 0) process.exitCode = code ?? 1;
};
