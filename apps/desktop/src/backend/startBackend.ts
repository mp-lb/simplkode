import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import type { Writable } from "node:stream";
import { exchangeBootstrapToken } from "@mp-lb/simplcode-core";
import { findFreePort } from "./findFreePort";
import { renderBootstrap } from "./renderBootstrap";
import { waitForServer } from "./waitForServer";

/**
 * Starts the local server (T3 Code's, in apps/server) as a child process,
 * the way T3's desktop app does: Electron runs it as Node, with a bootstrap
 * token on file descriptor 3. The URLs are known at once; the bearer token
 * resolves once the server is up and has accepted the bootstrap token.
 */
export const startBackend = async (input: {
  /** apps/server/src/simplcode/main.ts, or its bundle once packaged. */
  entry: string;
  /** The server's home folder: settings, logs, caches. */
  home: string;
  /** The person's chats and the engine's database, such as ~/Documents/Simplcode. */
  dataDir: string;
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
    renderBootstrap({ port, home: input.home, dataDir: input.dataDir, token }),
  );

  const exited = new Promise<never>((_resolve, reject) =>
    child.once("exit", (code) =>
      reject(new Error(`The local server exited (code ${code}).`)),
    ),
  );

  const bearerToken = Promise.race([waitForServer(httpBaseUrl), exited]).then(
    () => exchangeBootstrapToken(httpBaseUrl, token, "Simplcode desktop"),
  );

  // Logged here; the renderer sees the rejection when it asks for the token.
  bearerToken.catch((error: unknown) => console.error(error));

  return {
    httpBaseUrl,
    bearerToken,
    stop: () => child.kill("SIGTERM"),
  };
};
