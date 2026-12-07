import type { Repo, RepoId, SessionRepo } from "@mp-lb/simplkode-app"
import type { MentionFolder } from "./MentionFolder"

/** Turns a draft's chosen repo ids or a session's linked repos into mention folders. */
export const mentionFoldersFromRepos = (
  repos: ReadonlyArray<Repo>,
  selection: ReadonlyArray<RepoId | SessionRepo>
): MentionFolder[] => {
  const byId = new Map(repos.map((repo) => [repo.id, repo] as const))
  const seen = new Set<string>()
  const folders: MentionFolder[] = []

  for (const item of selection) {
    const id = typeof item === "string" ? item : item.id
    const repo = byId.get(id)
    if (!repo) continue

    const path =
      typeof item === "string"
        ? repo.localPath
        : (item.worktree ?? repo.localPath)

    if (seen.has(path)) continue
    seen.add(path)
    folders.push({ path, label: repo.slug })
  }

  return folders
}
