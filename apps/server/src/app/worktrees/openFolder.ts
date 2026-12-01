import { spawn } from "node:child_process";

const opener: Record<string, string> = {
  darwin: "open",
  win32: "explorer",
};

/** Opens `path` in the system's file manager, without waiting for it. */
export function openFolder(path: string) {
  const child = spawn(opener[process.platform] ?? "xdg-open", [path], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.on("error", () => undefined);
  child.unref();
}
