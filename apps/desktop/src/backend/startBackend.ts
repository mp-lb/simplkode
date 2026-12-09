import { type ChildProcess, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Writable } from "node:stream";
import { exchangeBootstrapToken } from "@mp-lb/simplkode-core";
import { findFreePort } from "./findFreePort";
import { renderBootstrap } from "./renderBootstrap";
import { stopChild } from "./stopChild";
import { waitForServer } from "./waitForServer";

// Matches SERVER_EXIT_CODE_STATE_DIR_OWNED in @mp-lb/simplkode-contracts.
const STATE_DIR_OWNED_EXIT_CODE = 78;
const LOCK_RETRY_ATTEMPTS = 20;
const LOCK_RETRY_DELAY_MS = 250;

const delay = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };

    signal.addEventListener("abort", onAbort, { once: true });
  });

/**
 * Starts the local server (T3 Code's, in apps/server) as a child process,
 * the way T3's desktop app does: Electron runs it as Node, with a bootstrap
 * token on file descriptor 3. The URLs are known at once; the bearer token
 * resolves once the server is up and has accepted the bootstrap token.
 */
export const startBackend = async (input: {
  /** apps/server/src/simplkode/main.ts, or its bundle once packaged. */
  entry: string;
  /** The server's home folder: settings, logs, caches. */
  home: string;
  /** The person's chats and the engine's database, such as ~/Documents/simplkode. */
  dataDir: string;
}) => {
  const port = await findFreePort();
  const token = randomBytes(32).toString("hex");
  const httpBaseUrl = `http://127.0.0.1:${port}`;

  mkdirSync(input.home, { recursive: true });

  // Reuse V8 bytecode across launches (AppImage mount paths change every run).
  const compileCacheEnv = process.env.APPIMAGE
    ? {}
    : { NODE_COMPILE_CACHE: join(input.home, "compile-cache") };

  const stopController = new AbortController();
  let currentChild: ChildProcess | null = null;
  let stopPromise: Promise<void> | null = null;
  let failed = false;

  const spawnOnce = async (): Promise<void> => {
    const child = spawn(
      process.execPath,
      [input.entry, "--mode", "desktop", "--bootstrap-fd", "3"],
      {
        env: { ...process.env, ...compileCacheEnv, ELECTRON_RUN_AS_NODE: "1" },
        stdio: ["ignore", "inherit", "inherit", "pipe"],
      },
    );

    currentChild = child;

    (child.stdio[3] as Writable).end(
      renderBootstrap({
        port,
        home: input.home,
        dataDir: input.dataDir,
        token,
        platform: process.platform,
      }),
    );

    const pollController = new AbortController();
    const onStop = () => pollController.abort();
    stopController.signal.addEventListener("abort", onStop, { once: true });

    const exited = new Promise<number | null>((resolve) =>
      child.once("exit", (code) => {
        pollController.abort();
        resolve(code);
      }),
    );

    try {
      const outcome = await Promise.race([
        waitForServer(httpBaseUrl, { signal: pollController.signal }).then(
          () => ({ ok: true as const }),
        ),
        exited.then((code) => ({ ok: false as const, code })),
      ]);

      if (!outcome.ok) {
        const error = new Error(
          `The local server exited (code ${outcome.code}).`,
        );

        Object.assign(error, { exitCode: outcome.code });
        throw error;
      }
    } finally {
      pollController.abort();
      stopController.signal.removeEventListener("abort", onStop);
    }
  };

  const boot = (): Promise<string> => {
    const promise = (async () => {
      for (let attempt = 0; ; attempt++) {
        if (stopController.signal.aborted) {
          throw new Error("The local server was stopped.");
        }

        try {
          await spawnOnce();
          return await exchangeBootstrapToken(
            httpBaseUrl,
            token,
            "simplkode desktop",
          );
        } catch (error: unknown) {
          const exitCode =
            error instanceof Error && "exitCode" in error
              ? (error as { exitCode: unknown }).exitCode
              : undefined;

          // After an update restart, the previous instance's server may still
          // be releasing its ownership lock for a moment.
          if (
            exitCode === STATE_DIR_OWNED_EXIT_CODE &&
            attempt < LOCK_RETRY_ATTEMPTS &&
            !stopController.signal.aborted
          ) {
            await delay(LOCK_RETRY_DELAY_MS, stopController.signal);
            continue;
          }

          failed = true;
          throw error;
        }
      }
    })();

    // Logged here; the renderer sees the rejection when it asks for the token.
    promise.catch((error: unknown) => console.error(error));
    return promise;
  };

  let currentBearerToken = boot();

  return {
    httpBaseUrl,
    get bearerToken(): Promise<string> {
      if (failed && !stopController.signal.aborted) {
        failed = false;
        currentBearerToken = boot();
      }

      return currentBearerToken;
    },
    stop: () => {
      stopPromise ??= (() => {
        stopController.abort();
        return stopChild(currentChild);
      })();

      return stopPromise;
    },
  };
};
