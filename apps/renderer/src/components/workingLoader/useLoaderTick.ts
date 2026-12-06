import { useSyncExternalStore } from "react"
import { loaderFrameMs } from "./loaderGrid"

const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

/** The current frame, read off the wall clock so every loader agrees. */
const currentTick = () => Math.floor(Date.now() / loaderFrameMs)

/** One shared timer for every loader on screen, running only while one is. */
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  timer ??= setInterval(() => {
    for (const notify of listeners) notify()
  }, loaderFrameMs)

  return () => {
    listeners.delete(listener)

    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The shared clock's tick; the same for every loader on screen. */
export function useLoaderTick() {
  return useSyncExternalStore(subscribe, currentTick)
}
