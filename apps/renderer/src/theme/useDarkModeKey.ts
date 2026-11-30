import { useEffect } from "react"
import { isEditableTarget } from "./isEditableTarget"

/** Pressing D (outside text fields) flips between light and dark. */
export function useDarkModeKey(
  effectiveMode: "light" | "dark",
  setMode: (mode: "light" | "dark") => void
) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.key.toLowerCase() !== "d" ||
        isEditableTarget(event.target)
      ) {
        return
      }

      setMode(effectiveMode === "dark" ? "light" : "dark")
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [effectiveMode, setMode])
}
