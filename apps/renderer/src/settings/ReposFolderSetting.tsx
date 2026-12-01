import { useState } from "react"
import { Input } from "@/components/ui/input"
import { useAppSettings } from "../appSettings/useAppSettings"
import { useSaveAppSettings } from "../appSettings/useSaveAppSettings"
import { SettingRow } from "./SettingRow"

/** Where repos live. Saves when the field loses focus or on Enter; blank unsets it. */
export function ReposFolderSetting() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [editing, setEditing] = useState<string | null>(null)
  const stored = settings?.reposFolder ?? ""
  const value = editing ?? stored

  const commit = () => {
    if (!settings || editing === null) return
    const folder = editing.trim()
    setEditing(null)
    if (folder !== stored)
      save({ ...settings, reposFolder: folder === "" ? null : folder })
  }

  return (
    <SettingRow
      label="Repos folder"
      description="Where your repos live. New repos go in <folder>/<slug>."
    >
      <Input
        aria-label="Repos folder"
        placeholder="~/Work"
        className="w-56"
        disabled={!settings}
        value={value}
        onChange={(event) => setEditing(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit()
        }}
      />
    </SettingRow>
  )
}
