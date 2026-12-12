// simplkode dev tool (not from T3 Code).
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import type { FaultyLink } from "./faultyLink.ts";

const cli = join(import.meta.dirname, "../../../cli");

/**
 * A headless computer: the CLI, built now, running `simplkode up` in a
 * throwaway home, signed in to `account` and reaching the relay through
 * `link`. Resolves once it says it's up; stops with the scope.
 */
export const startHeadless = (input: {
  readonly link: FaultyLink;
  readonly account: string;
}) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      execFileSync("pnpm", ["run", "build"], { cwd: cli, stdio: "ignore" });
      const home = mkdtempSync(join(tmpdir(), "simplkode-up-"));
      const up = spawn(
        process.execPath,
        [join(cli, "dist/simplkode.mjs"), "up", "--home", home],
        {
          env: {
            ...process.env,
            SIMPLKODE_RELAY_URL: input.link.url,
            SIMPLKODE_FLEET_TEST_TOKEN: `token-${input.account}`,
          },
          stdio: ["ignore", "pipe", "pipe"],
        },
      );
      let output = "";
      up.stdout.on("data", (data: Buffer) => (output += data.toString()));
      up.stderr.on("data", (data: Buffer) => (output += data.toString()));
      process.on("exit", () => up.kill("SIGTERM"));
      const started = Date.now();
      while (!output.includes("is up")) {
        if (up.exitCode !== null || Date.now() - started > 60_000)
          throw new Error(`simplkode up didn't start: ${output}`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return { up, output: () => output };
    }),
    ({ up }) =>
      Effect.promise(
        () =>
          new Promise<void>((resolve) => {
            if (up.exitCode !== null) return resolve();
            up.once("exit", () => resolve());
            up.kill("SIGTERM");
          }),
      ),
  );
