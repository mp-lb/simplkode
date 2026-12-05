import type { FolderEntry } from "./FolderEntry.ts";

const basenameOf = (path: string): string => {
  const slash = path.lastIndexOf("/");
  return slash >= 0 ? path.slice(slash + 1) : path;
};

const depthOf = (path: string): number => {
  let depth = 0;
  for (let i = 0; i < path.length; i++) {
    if (path[i] === "/") depth += 1;
  }
  return depth;
};

const fuzzySubsequenceScore = (text: string, query: string): number | null => {
  let qi = 0;
  let consecutive = 0;
  let bonus = 0;

  for (let ti = 0; ti < text.length && qi < query.length; ti++) {
    if (text[ti] === query[qi]) {
      consecutive += 1;
      const boundary =
        ti === 0 ||
        text[ti - 1] === "/" ||
        text[ti - 1] === "-" ||
        text[ti - 1] === "_" ||
        text[ti - 1] === ".";
      bonus += consecutive * 2 + (boundary ? 6 : 0);
      qi += 1;
    } else {
      consecutive = 0;
    }
  }

  return qi === query.length ? bonus : null;
};

/**
 * Scores a folder entry against `query`; returns null when it doesn't match.
 * Higher scores rank first, preferring basename prefix/substring matches and
 * shallower paths.
 */
export const scoreFileMatch = (
  entry: FolderEntry,
  rawQuery: string,
): number | null => {
  const query = rawQuery.trim().replaceAll("\\", "/").replace(/^\.\//, "").toLowerCase();
  const depthPenalty = depthOf(entry.path) * 4;
  const kindBonus = entry.kind === "file" ? 2 : 0;

  if (query === "") {
    return 100 - depthPenalty + kindBonus;
  }

  const lowerPath = entry.path.toLowerCase();
  const lowerBase = basenameOf(lowerPath);

  if (lowerBase === query) return 1000 - depthPenalty + kindBonus;
  if (lowerBase.startsWith(query)) return 800 - depthPenalty + kindBonus;
  if (lowerPath === query) return 750 + kindBonus;
  if (lowerPath.startsWith(query)) return 650 - depthPenalty + kindBonus;

  const baseIndex = lowerBase.indexOf(query);
  if (baseIndex >= 0) return 500 - baseIndex * 2 - depthPenalty + kindBonus;

  const pathIndex = lowerPath.indexOf(query);
  if (pathIndex >= 0) return 350 - pathIndex - depthPenalty + kindBonus;

  const baseFuzzy = fuzzySubsequenceScore(lowerBase, query);
  if (baseFuzzy !== null) return 200 + baseFuzzy - depthPenalty + kindBonus;

  const pathFuzzy = fuzzySubsequenceScore(lowerPath, query);
  if (pathFuzzy !== null) return 100 + pathFuzzy - depthPenalty + kindBonus;

  return null;
};
