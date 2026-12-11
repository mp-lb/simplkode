import { useAtom } from "jotai"
import { themeTemperatureAtom } from "../theme/themeTemperatureAtom"
import { ChoiceTabs } from "./ChoiceTabs"
import { SettingRow } from "./SettingRow"

const options = [
  { value: "cool", label: "Cool" },
  { value: "warm", label: "Warm" },
  { value: "noir", label: "Noir" },
] as const

export function ThemeTemperatureSetting() {
  const [temperature, setTemperature] = useAtom(themeTemperatureAtom)

  return (
    <SettingRow
      label="Temperature"
      description="How the greys are tinted. Noir is also higher contrast."
    >
      <ChoiceTabs
        label="Temperature"
        options={options}
        value={temperature}
        onChange={setTemperature}
      />
    </SettingRow>
  )
}
