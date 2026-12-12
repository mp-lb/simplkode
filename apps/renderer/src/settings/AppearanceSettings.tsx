import { ChatWidthSetting } from "./ChatWidthSetting"
import { ThemeFontSetting } from "./ThemeFontSetting"
import { ThemeModeSetting } from "./ThemeModeSetting"
import { ThemeTemperatureSetting } from "./ThemeTemperatureSetting"

/** How the app looks: in General settings and in onboarding. */
export function AppearanceSettings() {
  return (
    <div className="divide-y">
      <ThemeModeSetting />
      <ThemeTemperatureSetting />
      <ThemeFontSetting />
      <ChatWidthSetting />
    </div>
  )
}
