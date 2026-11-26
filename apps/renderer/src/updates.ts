import { createAutoUpdater } from "@mp-lb/electron-kit/react"
import { getDesktop } from "./getDesktop"

/** One update controller for the whole renderer. */
export const updates = createAutoUpdater(() => getDesktop()?.updater)

if (import.meta.hot) import.meta.hot.dispose(() => updates.dispose())
