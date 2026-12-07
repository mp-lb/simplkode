import { homedir } from "node:os";
import { join } from "node:path";
import {
  fromSystemError,
  runInTerminal,
  runScript,
  type IntegrationDriver,
} from "@mp-lb/simplkode-integration-core";
import { addToPath, perPlatform } from "@mp-lb/simplkode-system";
import * as Effect from "effect/Effect";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

/**
 * OpenCode's integration: installs it with its own installer (into
 * `~/.opencode/bin`), or npm on Windows. OpenCode works without signing in,
 * using its free models; connecting a model provider is `opencode auth
 * login`, which is interactive, so it runs in a terminal.
 */
export const openCodeIntegration: IntegrationDriver<ChildProcessSpawner.ChildProcessSpawner> = {
  id: "opencode",
  kind: "agent",
  name: "OpenCode",
  description: "An open source coding agent that works with many model providers, including free models.",
  install: {
    platforms: ["macos", "linux", "windows"],
    run: (context) =>
      Effect.gen(function* () {
        const script = yield* perPlatform("install OpenCode", {
          macos: "curl -fsSL https://opencode.ai/install | bash",
          linux: "curl -fsSL https://opencode.ai/install | bash",
          windows: "npm install -g opencode-ai",
        }).pipe(Effect.mapError(fromSystemError));
        yield* runScript(context, script, "Installing OpenCode");
        yield* addToPath(join(homedir(), ".opencode", "bin"));
        return "Installed OpenCode.";
      }),
  },
  signIn: {
    platforms: ["macos", "linux", "windows"],
    label: "Connect a model provider",
    offeredWhen: (state) => state.installed,
    run: (context) =>
      Effect.as(
        runInTerminal(context, "opencode auth login"),
        "Finish connecting in the terminal, then test OpenCode to load its models.",
      ),
  },
};
