// @effect-diagnostics nodeBuiltinImport:off
import * as NodePath from "node:path";

/**
 * Where Claude Code writes a session's transcript: its config folder's
 * `projects/<working folder, with every other character a dash>/<session id>.jsonl`.
 */
export function claudeTranscriptPath(input: {
  readonly cwd: string;
  readonly sessionId: string;
  readonly home: string;
  /** CLAUDE_CONFIG_DIR, when set. */
  readonly configDir?: string | undefined;
}): string {
  const configDir =
    input.configDir?.trim() || NodePath.join(input.home, ".claude");
  return NodePath.join(
    configDir,
    "projects",
    input.cwd.replace(/[^a-zA-Z0-9]/g, "-"),
    `${input.sessionId}.jsonl`,
  );
}
