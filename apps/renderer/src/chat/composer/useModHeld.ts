import { useEffect, useState } from "react"
import { isMac } from "../../shortcuts/isMac"

/** Whether `mod` (⌘ on macOS, Ctrl elsewhere) is held down right now. */
export function useModHeld(enabled: boolean): boolean {
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!enabled) return

    const mac = isMac()

    const sync = (event: KeyboardEvent) =>
      setHeld(mac ? event.metaKey : event.ctrlKey)

    const release = () => setHeld(false)

    window.addEventListener("keydown", sync)
    window.addEventListener("keyup", sync)
    window.addEventListener("blur", release)

    return () => {
      window.removeEventListener("keydown", sync)
      window.removeEventListener("keyup", sync)
      window.removeEventListener("blur", release)
    }
  }, [enabled])

  return enabled && held
}
