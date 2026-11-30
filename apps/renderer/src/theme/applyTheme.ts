import { themeFonts, type ThemeFont } from "./themeFonts"
import type { ThemeTemperature } from "./themeTemperatures"

/** Puts the appearance on <html> as classes, which index.css styles. */
export function applyTheme(
  mode: "light" | "dark",
  temperature: ThemeTemperature,
  font: ThemeFont
) {
  const root = document.documentElement

  root.classList.toggle("dark", mode === "dark")
  root.style.colorScheme = mode
  root.classList.toggle("theme-cool", temperature === "cool")
  root.classList.toggle("theme-noir", temperature === "noir")

  for (const option of themeFonts) {
    root.classList.toggle(option.className, font === option.id)
  }
}
