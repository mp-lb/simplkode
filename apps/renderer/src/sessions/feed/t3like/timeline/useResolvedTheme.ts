import { useAtomValue } from "jotai"
import { themeModeAtom } from "../../../../theme/themeModeAtom"
import { useSystemTheme } from "../../../../theme/useSystemTheme"

/** Whether the app shows light or dark, as T3's rows read `resolvedTheme`. */
export function useResolvedTheme(): "light" | "dark" {
  const mode = useAtomValue(themeModeAtom)
  const systemTheme = useSystemTheme()

  return mode === "auto" ? systemTheme : mode
}
