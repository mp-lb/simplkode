import { useSyncExternalStore } from "react"

const frameMs = 160

const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

/** The current frame, read off the wall clock so every spinner agrees. */
const currentTick = () => Math.floor(Date.now() / frameMs)

/** One shared timer for every spinner on screen, running only while one is. */
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  timer ??= setInterval(() => {
    for (const notify of listeners) notify()
  }, frameMs)

  return () => {
    listeners.delete(listener)

    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** Which of `count` frames to show now; the same for every caller. */
export function useSpinnerFrame(count: number) {
  return useSyncExternalStore(subscribe, currentTick) % count
}
