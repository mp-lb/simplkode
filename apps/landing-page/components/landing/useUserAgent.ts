import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/** The browser's user agent, or "" while rendering on the server. */
export const useUserAgent = () =>
  useSyncExternalStore(
    subscribe,
    () => navigator.userAgent,
    () => ""
  )
