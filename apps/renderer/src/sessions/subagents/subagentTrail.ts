import type { SessionId } from "@mp-lb/simplkode-sessions"

/**
 * The subagents open beside a session, outermost first; the side pane shows
 * the last. Opening one from depth `from` (0 for the session itself, `n` for
 * the trail's `n`th subagent) replaces whatever was open deeper than that.
 */
export function openInTrail(
  trail: ReadonlyArray<SessionId>,
  from: number,
  id: SessionId
): ReadonlyArray<SessionId> {
  return [...trail.slice(0, from), id]
}
