import type { AppSettings } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Input } from "@/components/ui/input"
import { useAppSettings } from "../appSettings/useAppSettings"
import { useSaveAppSettings } from "../appSettings/useSaveAppSettings"
import { SettingRow } from "./SettingRow"

/**
 * A folder among the server-side settings, typed as a path (`~` is the
 * home folder). Saves when the field loses focus or on Enter; blank keeps
 * what was there.
 */
export function FolderSetting({
  setting,
  label,
  description,
  placeholder,
}: {
  setting: "reposFolder" | "worktreesFolder"
  label: string
  description: string
  placeholder: string
}) {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [editing, setEditing] = useState<string | null>(null)
  const stored = settings?.[setting] ?? ""
  const value = editing ?? stored

  const commit = () => {
    if (!settings || editing === null) return
    const folder = editing.trim()
    setEditing(null)
    if (folder !== "" && folder !== stored)
      save({ ...settings, [setting]: folder } satisfies AppSettings)
  }

  return (
    <SettingRow label={label} description={description}>
      <Input
        aria-label={label}
        placeholder={placeholder}
        className="w-72"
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
