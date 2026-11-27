import { useEffect, useState } from "react"
import { getSessionsBridge } from "./getSessionsBridge"
import type { SessionDefaults } from "./SessionsBridge"

export const useSessionDefaults = () => {
  const [defaults, setDefaults] = useState<SessionDefaults>()

  useEffect(() => {
    let active = true
    void getSessionsBridge()
      .defaults()
      .then((value) => {
        if (active) setDefaults(value)
      })

    return () => {
      active = false
    }
  }, [])

  return defaults
}
