import { useAtom } from "jotai"
import { themeModeAtom } from "../theme/themeModeAtom"
import { ChoiceTabs } from "./ChoiceTabs"
import { SettingRow } from "./SettingRow"

const options = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "auto", label: "Auto" },
] as const

export function ThemeModeSetting() {
  const [mode, setMode] = useAtom(themeModeAtom)

  return (
    <SettingRow label="Theme" description="Auto follows your system.">
      <ChoiceTabs
        label="Theme"
        options={options}
        value={mode}
        onChange={setMode}
      />
    </SettingRow>
  )
}
