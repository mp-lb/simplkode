import { useSyncExternalStore } from "react"

const subscribe = (listener: () => void) => {
  window.addEventListener("focus", listener)
  window.addEventListener("blur", listener)

  return () => {
    window.removeEventListener("focus", listener)
    window.removeEventListener("blur", listener)
  }
}

/** Whether the user is in this window, rather than another app. */
export function useWindowFocused(): boolean {
  return useSyncExternalStore(subscribe, () => document.hasFocus())
}
