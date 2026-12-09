// @effect-diagnostics nodeBuiltinImport:off - a one-off read of another app's files.
import { homedir } from "node:os";
import { join } from "node:path";

/** Where Claude Code keeps its transcripts, one folder per working folder. */
export const claudeProjectsDir = (): string =>
  join(
    process.env.CLAUDE_CONFIG_DIR?.trim() || join(homedir(), ".claude"),
    "projects",
  );
