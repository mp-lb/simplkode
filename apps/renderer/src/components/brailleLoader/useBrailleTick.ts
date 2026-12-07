import { useSyncExternalStore } from "react"
import { brailleFrameMs } from "./brailleFrames"

const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

/** The current frame, read off the wall clock so every spinner agrees. */
const currentTick = () => Math.floor(Date.now() / brailleFrameMs)

/** One shared timer for every spinner on screen, running only while one is. */
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  timer ??= setInterval(() => {
    for (const notify of listeners) notify()
  }, brailleFrameMs)

  return () => {
    listeners.delete(listener)

    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** The shared clock's tick; the same for every braille spinner on screen. */
export function useBrailleTick() {
  return useSyncExternalStore(subscribe, currentTick)
}
