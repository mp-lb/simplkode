import { useAtom } from "jotai"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { themeFontAtom } from "../theme/themeFontAtom"
import { type ThemeFont, themeFonts } from "../theme/themeFonts"
import { SettingRow } from "./SettingRow"

const items = themeFonts.map((font) => ({ value: font.id, label: font.label }))

export function ThemeFontSetting() {
  const [font, setFont] = useAtom(themeFontAtom)

  return (
    <SettingRow label="Font">
      <Select
        items={items}
        value={font}
        onValueChange={(next) => setFont(next as ThemeFont)}
      >
        <SelectTrigger className="w-40" aria-label="Font">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {themeFonts.map((option) => (
            <SelectItem
              key={option.id}
              value={option.id}
              className={option.className}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingRow>
  )
}
