// Simplcode dev tool (not from T3 Code).
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  AuthAccessTokenType,
  AuthEnvironmentBootstrapTokenType,
  AuthTokenExchangeGrantType,
} from "@mp-lb/simplcode-contracts";

/**
 * Starts the server the way the desktop app does, in a fresh home (or the
 * given one), and signs
 * in with its bootstrap token. Set SMOKE_SERVER_LOGS=1 to see its logs.
 * `dataDir` points it at an app's chats and database, as the desktop app does.
 */
export async function startDevServer(
  port = 3795,
  existingHome?: string,
  dataDir?: string,
) {
  const httpBaseUrl = `http://127.0.0.1:${port}`;
  const token = randomBytes(32).toString("hex");
  const home = existingHome ?? mkdtempSync(join(tmpdir(), "simplcode-smoke-"));
  const server = spawn(
    process.execPath,
    [
      join(import.meta.dirname, "../../src/simplcode/main.ts"),
      "--bootstrap-fd",
      "3",
    ],
    {
      stdio: [
        "ignore",
        process.env.SMOKE_SERVER_LOGS ? "inherit" : "ignore",
        "inherit",
        "pipe",
      ],
    },
  );
  (server.stdio[3] as NodeJS.WritableStream).end(
    `${JSON.stringify({
      mode: "desktop",
      noBrowser: true,
      port,
      simplcodeHome: home,
      ...(dataDir ? { dataDir } : {}),
      desktopBootstrapToken: token,
      shellEnvironmentPrepared: true,
    })}\n`,
  );
  process.on("exit", () => server.kill("SIGTERM"));
  const stop = () =>
    new Promise<void>((resolve) => {
      if (server.exitCode !== null) return resolve();
      server.once("exit", () => resolve());
      server.kill("SIGTERM");
    });

  for (let attempt = 0; ; attempt++) {
    if (attempt === 120) throw new Error("Server never became ready");
    if (server.exitCode !== null)
      throw new Error(`The server exited (code ${server.exitCode}).`);
    try {
      if ((await fetch(`${httpBaseUrl}/.well-known/simplcode/environment`)).ok)
        break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const response = await fetch(`${httpBaseUrl}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: AuthTokenExchangeGrantType,
      subject_token: token,
      subject_token_type: AuthEnvironmentBootstrapTokenType,
      requested_token_type: AuthAccessTokenType,
    }),
  });
  const bearerToken = ((await response.json()) as { access_token?: string })
    .access_token;
  if (!bearerToken) throw new Error(`Sign-in failed: ${response.status}`);

  return { httpBaseUrl, bearerToken, home, stop };
}
