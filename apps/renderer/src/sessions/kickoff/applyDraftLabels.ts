import type { SessionRepo } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { callSessions } from "../../server/callSessions"
import type { SessionsConnection } from "../../server/SessionsConnection"
import type { DraftLabels } from "../drafts/DraftHeader"

/** Gives a chat a draft just started the draft's labels and its repos. */
export function applyDraftLabels(
  { app }: SessionsConnection,
  session: SessionId,
  { tags, notes, pinned }: DraftLabels,
  repos: ReadonlyArray<SessionRepo>
) {
  if (repos.length > 0) void callSessions(app.setRepos({ id: session, repos }))
  if (tags.length > 0) void callSessions(app.setTags({ id: session, tags }))
  if (notes.trim() !== "")
    void callSessions(app.setNotes({ id: session, notes }))
  if (pinned) void callSessions(app.pin({ id: session, pinned: true }))
}
