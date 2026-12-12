import { useAtomValue } from "jotai"
import { chatWidthAtom } from "../../settings/chatWidthAtom"
import { themeModeAtom } from "../../theme/themeModeAtom"
import { themeTemperatureAtom } from "../../theme/themeTemperatureAtom"

/** The theme, its temperature and the chat width, e.g. "Dark, warm, wide chat". */
export function AppearanceSummary() {
  const mode = useAtomValue(themeModeAtom)
  const temperature = useAtomValue(themeTemperatureAtom)
  const width = useAtomValue(chatWidthAtom)
  const text = `${mode}, ${temperature}, ${width} chat`
  return text[0]?.toUpperCase() + text.slice(1)
}
