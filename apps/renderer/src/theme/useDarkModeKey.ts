import { useShortcut } from "../shortcuts/useShortcut"

/** The dark mode shortcut (D, outside text fields) flips between light and dark. */
export function useDarkModeKey(
  effectiveMode: "light" | "dark",
  setMode: (mode: "light" | "dark") => void
) {
  useShortcut("toggleDarkMode", (event) => {
    if (!event.repeat) setMode(effectiveMode === "dark" ? "light" : "dark")
  })
}
