import type { ExportedRepo } from "@mp-lb/simplkode-app";
import { repoTypes } from "./repoTypes.ts";

/**
 * Why `incoming` can't all be saved: two repos with one slug (ignoring case)
 * or a remote that doesn't fit its type. Empty when it can.
 */
export const repoImportProblems = (
  incoming: ReadonlyArray<ExportedRepo>,
): ReadonlyArray<string> => {
  const seen = new Set<string>();
  const problems: Array<string> = [];
  for (const repo of incoming) {
    const slug = repo.slug.toLowerCase();
    if (seen.has(slug)) problems.push(`${repo.slug}: listed more than once.`);
    seen.add(slug);
    const remote = repoTypes[repo.type].remoteProblem(repo.remote);
    if (remote !== null) problems.push(`${repo.slug}: ${remote}`);
  }
  return problems;
};
