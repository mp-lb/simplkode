import { ThemeFontSetting } from "./ThemeFontSetting"
import { ThemeModeSetting } from "./ThemeModeSetting"
import { ThemeTemperatureSetting } from "./ThemeTemperatureSetting"

export function AppearanceSettings() {
  return (
    <div className="divide-y">
      <ThemeModeSetting />
      <ThemeTemperatureSetting />
      <ThemeFontSetting />
    </div>
  )
}
