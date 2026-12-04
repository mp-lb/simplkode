import * as Effect from "effect/Effect";
import { findExecutable } from "./findExecutable.ts";
import { perPlatform } from "./perPlatform.ts";
import { startDetached } from "./startDetached.ts";
import { SystemError } from "./SystemError.ts";

const appleScriptString = (text: string) =>
  `"${text.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

// Keeps the window open after the command, so its output can be read.
const thenWait = (command: string) =>
  `${command}; echo; echo "Done. You can close this window."; exec "\${SHELL:-sh}"`;

/** Linux terminals, most specific first, each with how to run a command in it. */
const linuxTerminals: ReadonlyArray<
  readonly [string, (script: string) => ReadonlyArray<string>]
> = [
  ["x-terminal-emulator", (script) => ["-e", "sh", "-c", script]],
  ["gnome-terminal", (script) => ["--", "sh", "-c", script]],
  ["ptyxis", (script) => ["--", "sh", "-c", script]],
  ["konsole", (script) => ["-e", "sh", "-c", script]],
  ["xfce4-terminal", (script) => ["-x", "sh", "-c", script]],
  ["kitty", (script) => ["sh", "-c", script]],
  ["alacritty", (script) => ["-e", "sh", "-c", script]],
  ["wezterm", (script) => ["start", "--", "sh", "-c", script]],
  ["xterm", (script) => ["-e", "sh", "-c", script]],
];

const openLinuxTerminal = (command: string) =>
  Effect.gen(function* () {
    for (const [name, argsFor] of linuxTerminals) {
      const path = yield* findExecutable(name);
      if (path !== null)
        return yield* startDetached(path, argsFor(thenWait(command)));
    }

    return yield* new SystemError({
      reason: "not_found",
      message: "Couldn't find a terminal app to open.",
    });
  });

/**
 * Opens a new window of the user's terminal running `command` (shell text),
 * and leaves it open afterwards. It doesn't wait for the command: it's for
 * steps the user does themselves, such as an interactive sign-in.
 */
export const openTerminal = (command: string) =>
  Effect.flatten(
    perPlatform("open a terminal", {
      macos: startDetached("osascript", [
        "-e",
        `tell application "Terminal" to do script ${appleScriptString(command)}`,
        "-e",
        'tell application "Terminal" to activate',
      ]),
      linux: openLinuxTerminal(command),
      windows: startDetached("cmd.exe", [
        "/c",
        "start",
        '""',
        "cmd.exe",
        "/k",
        command,
      ]),
    }),
  );
