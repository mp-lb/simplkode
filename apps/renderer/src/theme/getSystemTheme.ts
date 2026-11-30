export const colorSchemeQuery = "(prefers-color-scheme: dark)"

/** Whether the operating system is in light or dark mode. */
export function getSystemTheme(): "light" | "dark" {
  return window.matchMedia(colorSchemeQuery).matches ? "dark" : "light"
}
