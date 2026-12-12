import {
  runScript,
  signInInTerminal,
  type IntegrationDriver,
} from "@mp-lb/simplkode-integration-core";
import * as Effect from "effect/Effect";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

const NAME = "Codex";

/**
 * Codex's integration: installs it from npm (`@openai/codex`), and signs in
 * and out with `codex login` and `codex logout`.
 */
export const codexIntegration: IntegrationDriver<ChildProcessSpawner.ChildProcessSpawner> = {
  id: "codex",
  kind: "agent",
  name: NAME,
  description: "OpenAI's coding agent. Sign in with a ChatGPT plan or an OpenAI API key.",
  install: {
    platforms: ["macos", "linux", "windows"],
    run: (context) =>
      Effect.as(
        runScript(context, "npm install -g @openai/codex", "Installing Codex"),
        `Installed ${NAME}.`,
      ),
  },
  signIn: {
    platforms: ["macos", "linux", "windows"],
    run: (context) => signInInTerminal(context, "codex login", NAME),
  },
  signOut: {
    platforms: ["macos", "linux", "windows"],
    run: (context) =>
      Effect.as(runScript(context, "codex logout", "Signing out"), `Signed out of ${NAME}.`),
  },
};
