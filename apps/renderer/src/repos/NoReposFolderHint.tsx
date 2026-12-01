import { useSetAtom } from "jotai"
import { Button } from "@/components/ui/button"
import { useAppSettings } from "../appSettings/useAppSettings"
import { openDialogAtom } from "../toolbar/openDialogAtom"

/** Asks for a repos folder while there isn't one, with a way to set it. */
export function NoReposFolderHint() {
  const settings = useAppSettings()
  const setOpenDialog = useSetAtom(openDialogAtom)

  if (!settings || settings.reposFolder !== null) return null

  return (
    <p className="text-muted-foreground">
      Set a repos folder so new repos know where to go.{" "}
      <Button
        variant="link"
        className="h-auto p-0"
        onClick={() => setOpenDialog("settings")}
      >
        Open settings
      </Button>
    </p>
  )
}
