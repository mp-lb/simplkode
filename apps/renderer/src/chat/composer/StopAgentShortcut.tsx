import { useShortcut } from "../../shortcuts/useShortcut"

/**
 * The stop shortcut for a running chat. Render it only while the chat
 * runs, so the command palette offers Stop only then.
 */
export function StopAgentShortcut({ onStop }: { onStop: () => void }) {
  useShortcut("stopAgent", onStop)
  return null
}
