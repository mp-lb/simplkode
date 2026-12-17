import { useAtom } from "jotai"
import {
  ThemeFontSwitch,
  ThemeModeSwitch,
  ThemeToneSwitch,
} from "@/components/theme-controls"
import { themeFontAtom } from "../theme/themeFontAtom"
import { themeModeAtom } from "../theme/themeModeAtom"
import { themeTemperatureAtom } from "../theme/themeTemperatureAtom"
import { ChatWidthSetting } from "./ChatWidthSetting"
import { SettingRow } from "./SettingRow"

/** How the app looks: in General settings and in onboarding. */
export function AppearanceSettings() {
  const [mode, setMode] = useAtom(themeModeAtom)
  const [tone, setTone] = useAtom(themeTemperatureAtom)
  const [font, setFont] = useAtom(themeFontAtom)

  return (
    <div className="divide-y">
      <SettingRow label="Theme" description="Auto follows your system.">
        <ThemeModeSwitch value={mode} onChange={setMode} />
      </SettingRow>
      <SettingRow label="Tone" description="Noir increases contrast.">
        <ThemeToneSwitch value={tone} onChange={setTone} />
      </SettingRow>
      <SettingRow label="Font">
        <ThemeFontSwitch value={font} onChange={setFont} />
      </SettingRow>
      <ChatWidthSetting />
    </div>
  )
}
