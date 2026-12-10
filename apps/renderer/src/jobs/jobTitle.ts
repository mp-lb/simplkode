import type { Job } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"

/**
 * What a job is about, as its row and dialog head it: a worktree cleanup
 * by its chat's (or deleted draft's) title, so it reads like the chat
 * being cleaned up.
 */
export function jobTitle(
  job: Job,
  sessions: ReadonlyMap<SessionId, Session>
): string {
  switch (job.task.type) {
    case "clean_up_worktrees":
      return sessions.get(job.task.sessionId)?.title ?? "Archived chat"
    case "clean_up_draft_worktrees":
      return job.task.title
    case "delete_archived_chats":
      return "Deleting archived chats"
  }
}
