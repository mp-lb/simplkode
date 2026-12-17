import { useAppliedTheme } from "@mp-lb/theme"
import { useAtomValue } from "jotai"
import { syncTitleBarColors } from "./syncTitleBarColors"
import { themeFontAtom } from "./themeFontAtom"
import { themeModeAtom } from "./themeModeAtom"
import { themeTemperatureAtom } from "./themeTemperatureAtom"

export function ThemeSync() {
  const theme = useAtomValue(themeModeAtom)
  const themeTemperature = useAtomValue(themeTemperatureAtom)
  const themeFont = useAtomValue(themeFontAtom)
  useAppliedTheme({ theme, themeTemperature, themeFont }, syncTitleBarColors)
  return null
}
