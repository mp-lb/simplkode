import type { DraftContent, SessionLabels } from "@mp-lb/simplkode-app"

/**
 * A new chat's draft set up like a chat: the same repos, tags and worktree
 * setting, but none of its label, prompt, notes or pin. They count as set
 * by the user, so the organizer leaves them alone.
 */
export function duplicateDraft(
  labels: Pick<SessionLabels, "tags" | "repos"> | undefined
): DraftContent {
  const repos = labels?.repos ?? []

  return {
    sessionId: null,
    title: null,
    text: "",
    attachments: [],
    model: null,
    access: null,
    tags: labels?.tags ?? [],
    notes: "",
    pinned: false,
    repoIds: repos.map((repo) => repo.id),
    // A draft has one setting for every repo: in worktrees if any was.
    worktrees: repos.some((repo) => repo.worktree !== null),
    userSet: ["tags", "repos", "worktrees"],
    schedule: null,
  }
}
