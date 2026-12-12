import { useAtom } from "jotai"
import { chatWidthAtom } from "./chatWidthAtom"
import { chatWidths } from "./chatWidths"
import { ChoiceTabs } from "./ChoiceTabs"
import { SettingRow } from "./SettingRow"

const options = [
  { value: "narrow", label: chatWidths.narrow.label },
  { value: "wide", label: chatWidths.wide.label },
] as const

export function ChatWidthSetting() {
  const [width, setWidth] = useAtom(chatWidthAtom)

  return (
    <SettingRow label="Chat width" description="How wide a chat can get.">
      <ChoiceTabs
        label="Chat width"
        options={options}
        value={width}
        onChange={setWidth}
      />
    </SettingRow>
  )
}
