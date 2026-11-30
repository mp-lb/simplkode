import { useEffect, useState } from "react"
import { colorSchemeQuery, getSystemTheme } from "./getSystemTheme"

/** The operating system's light or dark mode, kept up to date. */
export function useSystemTheme() {
  const [systemTheme, setSystemTheme] = useState(getSystemTheme)

  useEffect(() => {
    const mediaQuery = window.matchMedia(colorSchemeQuery)
    const update = () => setSystemTheme(getSystemTheme())

    mediaQuery.addEventListener("change", update)
    return () => mediaQuery.removeEventListener("change", update)
  }, [])

  return systemTheme
}
