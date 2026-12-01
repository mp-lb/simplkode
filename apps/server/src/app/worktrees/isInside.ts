import { relative, isAbsolute } from "node:path";

/** Whether `path` is somewhere inside `folder` (not `folder` itself). */
export function isInside(folder: string, path: string): boolean {
  const rel = relative(folder, path);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}
