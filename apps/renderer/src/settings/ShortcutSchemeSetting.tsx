import { useAtom } from "jotai"
import { shortcutSchemeAtom } from "../shortcuts/shortcutSchemeAtom"
import { shortcutSchemes } from "../shortcuts/shortcutSchemes"
import { ChoiceTabs } from "./ChoiceTabs"
import { SettingRow } from "./SettingRow"

const options = [
  { value: "pro", label: shortcutSchemes.pro.label },
  { value: "simple", label: shortcutSchemes.simple.label },
] as const

export function ShortcutSchemeSetting() {
  const [scheme, setScheme] = useAtom(shortcutSchemeAtom)

  return (
    <SettingRow
      label="Shortcuts"
      description={shortcutSchemes[scheme].description}
    >
      <ChoiceTabs
        label="Keyboard shortcuts"
        options={options}
        value={scheme}
        onChange={setScheme}
      />
    </SettingRow>
  )
}
