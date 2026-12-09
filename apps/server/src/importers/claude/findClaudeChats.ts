// @effect-diagnostics nodeBuiltinImport:off - a one-off read of another app's files.
import { homedir } from "node:os";
import { sep } from "node:path";

import { listSessions } from "@anthropic-ai/claude-agent-sdk";

import type { ImportableChat } from "@mp-lb/simplkode-app";
import { claudeProjectsDir } from "./claudeProjectsDir.ts";
import { indexClaudeTranscripts } from "./indexClaudeTranscripts.ts";

/** A transcript written to this recently may belong to a Claude that's still working. */
const workingWindowMs = 2 * 60 * 1000;

/** `path` with the home folder shortened to `~`. */
const tildePath = (path: string): string => {
  const home = homedir();
  return path === home || path.startsWith(home + sep)
    ? `~${path.slice(home.length)}`
    : path;
};

/**
 * Claude Code's conversations on this machine that can be imported, newest
 * first, read with the Agent SDK (which skips subagent transcripts) without
 * changing them. Conversations simplkode ran itself, whose working folder is
 * inside `chatsDir`, are left out: they're already chats here.
 */
export const findClaudeChats = async (input: {
  readonly chatsDir: string;
}): Promise<ReadonlyArray<Omit<ImportableChat, "imported">>> => {
  const transcripts = indexClaudeTranscripts(claudeProjectsDir());
  if (transcripts.size === 0) return [];
  const ownChats = input.chatsDir + sep;
  const now = Date.now();
  const sessions = await listSessions();
  return sessions
    .filter((session) => !session.cwd?.startsWith(ownChats))
    .toSorted((a, b) => b.lastModified - a.lastModified)
    .flatMap((session): Array<Omit<ImportableChat, "imported">> => {
      const transcript = transcripts.get(session.sessionId);
      return transcript === undefined
        ? []
        : [
            {
              id: session.sessionId,
              source: `claude:${session.sessionId}`,
              title: session.summary.trim(),
              project: session.cwd ? tildePath(session.cwd) : null,
              updatedAt: new Date(session.lastModified).toISOString(),
              archived: false,
              working: now - session.lastModified < workingWindowMs,
              transcript,
            },
          ];
    });
};
