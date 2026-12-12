import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Writable } from "node:stream";
import { CliError } from "./CliError.ts";

// Matches SERVER_EXIT_CODE_STATE_DIR_OWNED in @mp-lb/simplkode-contracts.
const STATE_DIR_OWNED_EXIT_CODE = 78;

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });

/**
 * Starts simplkode's server headless, as the desktop app does: the server
 * bundled beside the CLI (`server.mjs`), with its home and data folder.
 * Resolves once it answers, with a promise for its exit; `stop` ends it.
 * Its logs go to `<home>/userdata/logs`.
 */
export const startServer = async (input: {
  readonly home: string;
  readonly dataDir: string;
}) => {
  const entry = fileURLToPath(new URL("./server.mjs", import.meta.url));
  if (!existsSync(entry))
    throw new CliError(
      `This build of the CLI has no server (${entry}). Build it with pnpm --filter @mp-lb/simplkode-cli build.`,
    );
  mkdirSync(input.home, { recursive: true });
  const port = await freePort();
  const httpBaseUrl = `http://127.0.0.1:${port}`;

  const child = spawn(
    process.execPath,
    [entry, "--mode", "desktop", "--bootstrap-fd", "3"],
    {
      env: {
        ...process.env,
        NODE_COMPILE_CACHE: join(input.home, "compile-cache"),
      },
      stdio: ["ignore", "ignore", "ignore", "pipe"],
    },
  );

  (child.stdio[3] as Writable).end(
    `${JSON.stringify({
      mode: "desktop",
      noBrowser: true,
      port,
      simplkodeHome: input.home,
      dataDir: input.dataDir,
      desktopBootstrapToken: randomBytes(32).toString("hex"),
      shellEnvironmentPrepared: false,
    })}\n`,
  );

  const exited = new Promise<number | null>((resolve) =>
    child.once("exit", (code) => resolve(code)),
  );

  const logs = join(input.home, "userdata", "logs");
  const runtime = join(input.home, "userdata", "server-runtime.json");

  for (let attempt = 0; ; attempt++) {
    if (child.exitCode !== null)
      throw new CliError(
        child.exitCode === STATE_DIR_OWNED_EXIT_CODE
          ? "simplkode is already running on this computer (the desktop app, or another simplkode up)."
          : `simplkode's server stopped as it started (code ${child.exitCode}). Its logs are in ${logs}.`,
      );
    if (attempt === 240)
      throw new CliError(
        `simplkode's server didn't start. Its logs are in ${logs}.`,
      );

    // Ready once it answers and has written where it runs, for the CLI.
    try {
      if (
        existsSync(runtime) &&
        (await fetch(`${httpBaseUrl}/.well-known/simplkode/environment`)).ok
      )
        break;
    } catch {
      // Not listening yet.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return {
    httpBaseUrl,
    logs,
    exited,
    stop: () => {
      if (child.exitCode === null) child.kill("SIGTERM");
      return exited;
    },
  };
};
