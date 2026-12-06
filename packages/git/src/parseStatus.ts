import type { GitChange, GitStatus } from "./GitStatus.ts";

// The path is everything after this many space-separated fields.
const pathAfter: Record<string, number> = { "1": 8, "2": 9, u: 10 };

const restAfter = (line: string, fields: number) =>
  line.split(" ").slice(fields).join(" ");

const parseChange = (line: string): GitChange | null => {
  if (line.startsWith("? ")) return { code: "??", path: line.slice(2) };
  const fields = pathAfter[line[0] ?? ""];
  if (fields === undefined) return null;
  const code = line.slice(2, 4).replaceAll(".", " ");
  // A rename's path is followed by a tab and the path it came from.
  const path = restAfter(line, fields).split("\t")[0] ?? "";
  return { code, path };
};

/** Reads `git status --porcelain=v2 --branch` output (without the recent commits). */
export function parseStatus(stdout: string): Omit<GitStatus, "recentCommits"> {
  let branch: string | null = null;
  let upstream: string | null = null;
  let ahead = 0;
  let behind = 0;
  const changes: GitChange[] = [];

  for (const line of stdout.split("\n")) {
    if (line.startsWith("# branch.head ")) {
      const head = line.slice("# branch.head ".length);
      branch = head === "(detached)" ? null : head;
    } else if (line.startsWith("# branch.upstream ")) {
      upstream = line.slice("# branch.upstream ".length);
    } else if (line.startsWith("# branch.ab ")) {
      const [a, b] = line.slice("# branch.ab ".length).split(" ");
      ahead = Math.abs(Number(a));
      behind = Math.abs(Number(b));
    } else {
      const change = parseChange(line);
      if (change) changes.push(change);
    }
  }

  return { branch, upstream, ahead, behind, changes };
}
