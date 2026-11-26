import { useUpdates, type UpdaterStatus } from "@mp-lb/electron-kit/react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { getDevBuild } from "./getDevBuild"
import { updates } from "./updates"

const clampPercent = (value: number) =>
  Math.min(100, Math.max(0, Math.round(value)))

export function UpdatesDialog() {
  const {
    appVersion,
    status,
    isChecking,
    isDownloading,
    isUpdateReady,
    isInstalling,
    checkForUpdates,
    installUpdate,
  } = useUpdates(updates)

  const isDev = getDevBuild() !== undefined

  const reopenManually =
    status?.status === "ready" && status.reopenManually === true

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" size="sm" />}>
        Updates
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Updates</DialogTitle>
          <DialogDescription>
            Simplcode {appVersion || "(unknown version)"}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm">
          {isDev
            ? "Updates are off in development builds."
            : describeStatus(status)}
        </p>
        {status?.status === "downloading" ? (
          <Progress
            aria-label="Download progress"
            value={clampPercent(status.percent)}
          />
        ) : null}
        <DialogFooter>
          {isUpdateReady ? (
            <Button
              disabled={isInstalling}
              onClick={() => void installUpdate()}
            >
              {reopenManually ? "Install and quit" : "Restart and update"}
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={isDev || isChecking || isDownloading}
              onClick={() => void checkForUpdates()}
            >
              Check for updates
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const describeStatus = (status: UpdaterStatus | null) => {
  switch (status?.status) {
    case undefined:
      return "Updates have not been checked yet."
    case "checking":
      return "Checking for updates…"
    case "available":
      return `Version ${status.version} is available.`
    case "up-to-date":
      return "Simplcode is up to date."
    case "downloading":
      return `Downloading update (${clampPercent(status.percent)}%)…`
    case "ready":
    case "web-ready":
      return "The update is ready to install."
    case "error":
      return `Update error: ${status.message}`
  }
}
