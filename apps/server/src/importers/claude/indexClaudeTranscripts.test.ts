import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assert, describe, it } from "@effect/vitest";

import { indexClaudeTranscripts } from "./indexClaudeTranscripts.ts";

const transcript = (
  projectsDir: string,
  project: string,
  file: string,
  mtime: number,
) => {
  const folder = join(projectsDir, project);
  mkdirSync(folder, { recursive: true });
  const path = join(folder, file);
  writeFileSync(path, "{}\n");
  utimesSync(path, mtime, mtime);
  return path;
};

describe("indexClaudeTranscripts", () => {
  it("finds each session's transcript, preferring the newest copy", () => {
    const projectsDir = mkdtempSync(join(tmpdir(), "claude-projects-"));
    transcript(projectsDir, "-old", "a.jsonl", 1_000);
    const newer = transcript(projectsDir, "-new", "a.jsonl", 2_000);
    const only = transcript(projectsDir, "-new", "b.jsonl", 1_000);
    transcript(projectsDir, "-new", "notes.txt", 1_000);
    mkdirSync(join(projectsDir, "-new", "a", "subagents"), { recursive: true });

    const index = indexClaudeTranscripts(projectsDir);

    assert.deepStrictEqual(
      [...index].toSorted(([a], [b]) => a.localeCompare(b)),
      [
        ["a", newer],
        ["b", only],
      ],
    );
  });

  it("is empty when Claude Code has no projects folder", () => {
    assert.strictEqual(
      indexClaudeTranscripts(join(tmpdir(), "no-such-claude")).size,
      0,
    );
  });
});
