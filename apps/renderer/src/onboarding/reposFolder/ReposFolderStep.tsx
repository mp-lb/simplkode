import { DEFAULT_REPOS_FOLDER } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAppSettings } from "../../appSettings/useAppSettings"
import { useSaveAppSettings } from "../../appSettings/useSaveAppSettings"
import { getDesktop } from "../../getDesktop"
import { StepActions } from "../StepActions"

/**
 * Sets the default repos folder: typed (`~` is the home folder) or picked
 * with the system's folder picker. Saved on Continue.
 */
export function ReposFolderStep({ onDone }: { onDone: () => void }) {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [draft, setDraft] = useState<string | null>(null)
  const folder = draft ?? settings?.reposFolder ?? ""

  const browse = async () => {
    const picked = await getDesktop()?.folders.pick(
      folder || DEFAULT_REPOS_FOLDER
    )

    if (picked) setDraft(picked)
  }

  const next = () => {
    const chosen = folder.trim()
    if (settings && chosen !== "" && chosen !== settings.reposFolder)
      save({ ...settings, reposFolder: chosen })
    onDone()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Input
          aria-label="Default repos folder"
          placeholder={DEFAULT_REPOS_FOLDER}
          disabled={!settings}
          value={folder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") next()
          }}
        />
        <Button
          variant="outline"
          disabled={!settings}
          onClick={() => void browse()}
        >
          Browse…
        </Button>
      </div>
      <StepActions canContinue={folder.trim() !== ""} onContinue={next} />
    </div>
  )
}
