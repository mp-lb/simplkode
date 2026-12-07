import type { InspectedRepoPath } from "@mp-lb/simplkode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { useAppSettings } from "../appSettings/useAppSettings"
import { defaultLocalPath } from "./defaultLocalPath"
import { RepoField } from "./RepoField"
import { useRepoActions } from "./useRepoActions"

/**
 * Adding a repo starts with its folder: once a path is given, the folder is
 * inspected (its `.simplkode/config.yaml`, else its checkout) and
 * `onInspected` gets what it found, to fill in the rest of the form.
 */
export function RepoPathStep({
  initialPath,
  onInspected,
  onCancel,
}: {
  /** The path typed before, when coming back to change it. */
  initialPath: string | null
  onInspected: (localPath: string, inspected: InspectedRepoPath) => void
  onCancel: () => void
}) {
  const actions = useRepoActions()
  const reposFolder = useAppSettings()?.reposFolder ?? null

  const [path, setPath] = useState(
    initialPath ?? (reposFolder ? `${reposFolder.replace(/\/+$/, "")}/` : "")
  )

  const [problem, setProblem] = useState<string | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  const inspect = async () => {
    const localPath = path.trim()

    if (localPath === "") {
      setProblem("Give its local path.")
      return
    }

    setBusy(true)
    setProblem(undefined)
    const result = await actions.inspectPath(localPath)
    setBusy(false)

    if (result.ok) onInspected(localPath, result.value)
    else setProblem(result.message)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void inspect()
      }}
    >
      <RepoField
        id="repo-local-path"
        label="Local path"
        placeholder={defaultLocalPath(reposFolder, "my-app") || "~/Work/my-app"}
        hint="The repo's folder on this machine. Settings in its .simplkode/config.yaml are filled in for you."
        autoFocus
        value={path}
        problem={problem}
        onChange={setPath}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Checking…" : "Continue"}
        </Button>
      </DialogFooter>
    </form>
  )
}
