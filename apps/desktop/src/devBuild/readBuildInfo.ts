import type { BuildInfo } from "@mp-lb/simplkode-core";
import { app } from "electron";
import { execFileSync } from "node:child_process";

const readGitBranch = (cwd: string) => {
  try {
    const branch = execFileSync("git", ["branch", "--show-current"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 2000,
    }).trim();

    return branch || null;
  } catch {
    return null;
  }
};

/** Packaged apps are releases; anything run from a checkout is a dev build. */
export const readBuildInfo = (): BuildInfo =>
  app.isPackaged
    ? { kind: "release" }
    : {
        kind: "dev",
        instance: process.env.ZAPPER_INSTANCE_KEY || "default",
        branch: readGitBranch(app.getAppPath()),
      };
