import { useUpdates } from "@mp-lb/electron-kit/react"
import { CircleArrowUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { updates } from "../updates"

/** Shows in the toolbar once an update is downloaded, and installs it. */
export function UpdateReadyButton() {
  const { status, isUpdateReady, isInstalling, installUpdate } =
    useUpdates(updates)

  if (!isUpdateReady) return null

  const reopenManually =
    status?.status === "ready" && status.reopenManually === true

  return (
    <Button
      size="xs"
      disabled={isInstalling}
      onClick={() => void installUpdate()}
      className="[-webkit-app-region:no-drag]"
    >
      <CircleArrowUp />
      {reopenManually ? "Install update and quit" : "Restart to update"}
    </Button>
  )
}
