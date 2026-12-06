import { useAtomValue } from "jotai"
import { appScreenAtom } from "../../appScreen/appScreenAtom"
import { useShortcut } from "../../shortcuts/useShortcut"

/**
 * The stop shortcut for a running chat on `screen`. Render it only while
 * the chat runs, so the command palette offers Stop only then; it stands
 * down while its screen is hidden.
 */
export function StopAgentShortcut({
  screen,
  onStop,
}: {
  screen: "agents" | "quickChats"
  onStop: () => void
}) {
  const shown = useAtomValue(appScreenAtom) === screen
  return shown ? <Registered onStop={onStop} /> : null
}

function Registered({ onStop }: { onStop: () => void }) {
  useShortcut("stopAgent", onStop)
  return null
}
