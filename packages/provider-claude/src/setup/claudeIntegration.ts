import { homedir } from "node:os";
import { join } from "node:path";
import {
  fromSystemError,
  runScript,
  signInInTerminal,
  type IntegrationDriver,
} from "@mp-lb/simplkode-integration-core";
import { addToPath, perPlatform } from "@mp-lb/simplkode-system";
import * as Effect from "effect/Effect";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

const NAME = "Claude Code";

/**
 * Claude Code's integration: installs it with Anthropic's native installer,
 * which puts `claude` in `~/.local/bin`, and signs in and out with
 * `claude auth`.
 */
export const claudeIntegration: IntegrationDriver<ChildProcessSpawner.ChildProcessSpawner> = {
  id: "claude",
  kind: "agent",
  name: NAME,
  description: "Anthropic's coding agent. Sign in with a Claude subscription or an Anthropic API key.",
  install: {
    platforms: ["macos", "linux", "windows"],
    run: (context) =>
      Effect.gen(function* () {
        const script = yield* perPlatform("install Claude Code", {
          macos: "curl -fsSL https://claude.ai/install.sh | bash",
          linux: "curl -fsSL https://claude.ai/install.sh | bash",
          windows:
            'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"',
        }).pipe(Effect.mapError(fromSystemError));
        yield* runScript(context, script, "Installing Claude Code");
        yield* addToPath(join(homedir(), ".local", "bin"));
        return `Installed ${NAME}.`;
      }),
  },
  signIn: {
    platforms: ["macos", "linux", "windows"],
    run: (context) => signInInTerminal(context, "claude auth login", NAME),
  },
  signOut: {
    platforms: ["macos", "linux", "windows"],
    run: (context) =>
      Effect.as(runScript(context, "claude auth logout", "Signing out"), `Signed out of ${NAME}.`),
  },
};
