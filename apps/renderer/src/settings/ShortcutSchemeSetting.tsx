import { useAtom } from "jotai"
import { shortcutSchemeAtom } from "../shortcuts/shortcutSchemeAtom"
import { shortcutSchemeOptions } from "../shortcuts/shortcutSchemeOptions"
import { shortcutSchemes } from "../shortcuts/shortcutSchemes"
import { ChoiceTabs } from "./ChoiceTabs"
import { SettingRow } from "./SettingRow"

export function ShortcutSchemeSetting() {
  const [scheme, setScheme] = useAtom(shortcutSchemeAtom)

  return (
    <SettingRow
      label="Shortcuts"
      description={shortcutSchemes[scheme].description}
    >
      <ChoiceTabs
        label="Keyboard shortcuts"
        options={shortcutSchemeOptions}
        value={scheme}
        onChange={setScheme}
      />
    </SettingRow>
  )
}
