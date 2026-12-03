import { useOpenSettings } from "../../settings/useOpenSettings"

/**
 * Good-to-know links under a new chat's message box, kept quiet: for now,
 * one to the preparation settings, which decide how new chats are filled
 * in automatically.
 */
export function DraftFootnotes() {
  const openSettings = useOpenSettings()

  return (
    <div className="flex justify-end text-xs text-muted-foreground">
      <button
        type="button"
        className="underline underline-offset-2 hover:text-foreground"
        onClick={() => openSettings("preparation")}
      >
        Change how agents are prepared
      </button>
    </div>
  )
}
