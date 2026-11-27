import { execFileSync } from "node:child_process";

/** Reads a file at the pinned commit, regardless of the checkout's state. */
export const readUpstreamFile = (
  checkout: string,
  commit: string,
  path: string,
): string =>
  execFileSync("git", ["-C", checkout, "show", `${commit}:${path}`], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
