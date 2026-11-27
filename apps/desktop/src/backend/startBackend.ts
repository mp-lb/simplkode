import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import type { Writable } from "node:stream";
import type { BackendConnection } from "./BackendConnection";
import { exchangeBootstrapToken } from "./exchangeBootstrapToken";
import { findFreePort } from "./findFreePort";
import { renderBootstrap } from "./renderBootstrap";
import { waitForServer } from "./waitForServer";

/**
 * Starts the local server (T3 Code's, in apps/server) as a child process,
 * the way T3's desktop app does: Electron runs it as Node, with a bootstrap
 * token on file descriptor 3. Resolves once it's signed in.
 */
export const startBackend = async (input: {
  /** apps/server/src/simplcode/main.ts, or its bundle once packaged. */
  entry: string;
  /** The server's T3 home: database, settings, logs. */
  home: string;
}) => {
  const port = await findFreePort();
  const token = randomBytes(32).toString("hex");
  const httpBaseUrl = `http://127.0.0.1:${port}`;

  mkdirSync(input.home, { recursive: true });

  const child = spawn(
    process.execPath,
    [input.entry, "--mode", "desktop", "--bootstrap-fd", "3"],
    {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      stdio: ["ignore", "inherit", "inherit", "pipe"],
    },
  );

  (child.stdio[3] as Writable).end(
    renderBootstrap({ port, home: input.home, token }),
  );

  const exited = new Promise<never>((_resolve, reject) =>
    child.once("exit", (code) =>
      reject(new Error(`The local server exited (code ${code}).`)),
    ),
  );

  await Promise.race([waitForServer(httpBaseUrl), exited]);

  const connection: BackendConnection = {
    httpBaseUrl,
    wsBaseUrl: `ws://127.0.0.1:${port}`,
    bearerToken: await exchangeBootstrapToken(httpBaseUrl, token),
  };

  return { connection, stop: () => child.kill("SIGTERM") };
};
