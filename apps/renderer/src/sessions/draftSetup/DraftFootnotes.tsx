import { useOpenSettings } from "../../settings/useOpenSettings"

/**
 * Good-to-know links under a new chat's message box, kept quiet: for now,
 * one to the organizer's settings, which decide how its suggestions are
 * made.
 */
export function DraftFootnotes() {
  const openSettings = useOpenSettings()

  return (
    <div className="flex justify-end text-xs text-muted-foreground">
      <button
        type="button"
        className="underline underline-offset-2 hover:text-foreground"
        onClick={() => openSettings("organization")}
      >
        Change how suggestions are made
      </button>
    </div>
  )
}
