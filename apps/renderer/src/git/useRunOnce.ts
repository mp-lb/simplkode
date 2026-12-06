import { useEffect, useLayoutEffect, useRef } from "react"

/** Runs `run` once when the component mounts, even in Strict Mode, which mounts twice. */
export function useRunOnce(run: () => void) {
  const started = useRef(false)
  const latest = useRef(run)
  useLayoutEffect(() => {
    latest.current = run
  })

  useEffect(() => {
    if (started.current) return
    started.current = true
    latest.current()
  }, [])
}
