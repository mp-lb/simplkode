import { AppearanceSettings } from "./AppearanceSettings"
import { ShortcutSchemeSetting } from "./ShortcutSchemeSetting"

/** Personal preferences: how the app looks and which shortcuts it uses. */
export function GeneralSettings() {
  return (
    <div className="divide-y">
      <AppearanceSettings />
      <ShortcutSchemeSetting />
    </div>
  )
}
