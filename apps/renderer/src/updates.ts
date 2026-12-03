import { createAutoUpdater } from "@mp-lb/electron-kit/react"
import { getDesktop } from "./getDesktop"

/**
 * How often to check for an update. Electron Kit checks every 5 minutes,
 * too slow for a release on every push; the feed's CDN can still serve a
 * copy up to 5 minutes old (raw.githubusercontent.com caches regardless of
 * query strings), so a release shows within about 5½ minutes.
 */
const CHECK_INTERVAL_MS = 30_000

/** One update controller for the whole renderer. */
export const updates = createAutoUpdater(() => getDesktop()?.updater)

// A check does nothing while one is running or an update is downloading or ready.
const checking = getDesktop()?.updater
  ? setInterval(() => void updates.checkForUpdates(), CHECK_INTERVAL_MS)
  : undefined

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    clearInterval(checking)
    updates.dispose()
  })
