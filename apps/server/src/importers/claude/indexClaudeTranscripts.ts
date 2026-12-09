// @effect-diagnostics nodeBuiltinImport:off - a one-off read of another app's files.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Claude Code's transcripts on this machine by session id. When a session's
 * `<session id>.jsonl` is in more than one project folder, the newest wins.
 */
export const indexClaudeTranscripts = (
  projectsDir: string,
): ReadonlyMap<string, string> => {
  if (!existsSync(projectsDir)) return new Map();
  const newest = new Map<string, { path: string; mtime: number }>();
  for (const project of readdirSync(projectsDir, { withFileTypes: true })) {
    if (!project.isDirectory()) continue;
    const folder = join(projectsDir, project.name);
    for (const file of readdirSync(folder)) {
      if (!file.endsWith(".jsonl")) continue;
      const path = join(folder, file);
      const mtime = statSync(path).mtimeMs;
      const sessionId = file.slice(0, -".jsonl".length);
      const known = newest.get(sessionId);
      if (known === undefined || mtime > known.mtime)
        newest.set(sessionId, { path, mtime });
    }
  }
  return new Map([...newest].map(([id, { path }]) => [id, path]));
};
