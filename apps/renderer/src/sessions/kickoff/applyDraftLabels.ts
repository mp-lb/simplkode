import type { PreparedRepos } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { callSessions } from "../../server/callSessions"
import type { SessionsConnection } from "../../server/SessionsConnection"
import type { DraftLabels } from "../drafts/DraftHeader"
import { addTag } from "../tags/addTag"

/**
 * Gives a chat a draft just started the draft's labels and its repos. The
 * repos' tags are added to the draft's, as the chat's own from then on.
 */
export function applyDraftLabels(
  { app }: SessionsConnection,
  session: SessionId,
  { tags: draftTags, notes, pinned }: DraftLabels,
  { repos, tags: repoTags }: Pick<PreparedRepos, "repos" | "tags">
) {
  const tags = repoTags.reduce(addTag, draftTags)

  if (repos.length > 0) void callSessions(app.setRepos({ id: session, repos }))
  if (tags.length > 0) void callSessions(app.setTags({ id: session, tags }))
  if (notes.trim() !== "")
    void callSessions(app.setNotes({ id: session, notes }))
  if (pinned) void callSessions(app.pin({ id: session, pinned: true }))
}
