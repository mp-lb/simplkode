import { useAtom, useAtomValue } from "jotai"
import { useEffect } from "react"
import { applyTheme } from "./applyTheme"
import { syncTitleBarColors } from "./syncTitleBarColors"
import { themeFontAtom } from "./themeFontAtom"
import { themeModeAtom } from "./themeModeAtom"
import { themeTemperatureAtom } from "./themeTemperatureAtom"
import { useDarkModeKey } from "./useDarkModeKey"
import { useSystemTheme } from "./useSystemTheme"

/** Keeps <html> styled with the appearance settings. Renders nothing. */
export function ThemeSync() {
  const [mode, setMode] = useAtom(themeModeAtom)
  const temperature = useAtomValue(themeTemperatureAtom)
  const font = useAtomValue(themeFontAtom)
  const systemTheme = useSystemTheme()
  const effectiveMode = mode === "auto" ? systemTheme : mode

  useEffect(() => {
    applyTheme(effectiveMode, temperature, font)
    syncTitleBarColors()
  }, [effectiveMode, temperature, font])

  useDarkModeKey(effectiveMode, setMode)

  return null
}
